import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db } from '@shared/persistence/db';
import { loadAll, type PersistedState } from './loadAll';
import { MIGRATIONS, migrate } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

const T0 = '2026-10-12T10:00:00.000Z';
const T1 = '2026-10-12T11:00:00.000Z';

let tmpDir: string;
let opened: Db[];

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-kilit-'));
  opened = [];
});

afterEach(() => {
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function openFile(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

function stateWith(order: Order): PersistedState {
  return {
    customers: [{ id: 'c1', name: 'A', phone: null, address: null, createdAt: T0, archivedAt: null }],
    orders: [order],
    brands: [], fabrics: [],
    pleatTypes: [], productVariants: [], contractClauses: [],
    settings: defaultShopSettings(),
  };
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: T0,
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: 100,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: 200,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms: [],
    ...overrides,
  };
}

describe('kilit kalıcılığı', () => {
  it('lockedAt yazılır, yüklenir; açılınca NULL olur, yeniden kilitlenince yeni an yazılır', () => {
    const db = openFile('a.db');
    migrate(db);
    const persister = createPersister(db, undefined, () => T0);
    persister.flush(stateWith(order()));
    expect(loadAll(db).orders[0].lockedAt).toBeNull();

    persister.flush(stateWith(order({ lockedAt: T0 })));
    expect(loadAll(db).orders[0].lockedAt).toBe(T0);
    expect(db.all<{ locked_at: string | null }>('SELECT locked_at FROM orders')[0].locked_at).toBe(T0);

    persister.flush(stateWith(order({ lockedAt: null })));
    expect(loadAll(db).orders[0].lockedAt).toBeNull();

    persister.flush(stateWith(order({ lockedAt: T1 })));
    expect(loadAll(db).orders[0].lockedAt).toBe(T1);
  });
});

describe('model no ve sipariş notu kalıcılığı', () => {
  it('model_no / note DB kolonlarına yazılır, yüklenir, boşalınca NULL olur', () => {
    const db = openFile('b.db');
    migrate(db);
    const persister = createPersister(db, undefined, () => T0);
    persister.flush(stateWith(order({ modelNo: 'A-12', note: 'satir1\nsatir2' })));
    const row = db.all<{ model_no: string | null; note: string | null }>('SELECT model_no, note FROM orders')[0];
    expect(row).toEqual({ model_no: 'A-12', note: 'satir1\nsatir2' });
    expect(loadAll(db).orders[0]).toMatchObject({ modelNo: 'A-12', note: 'satir1\nsatir2' });

    persister.flush(stateWith(order({ modelNo: null, note: null })));
    expect(loadAll(db).orders[0]).toMatchObject({ modelNo: null, note: null });
  });

  it('yedek round-trip: model no ve not yerinde gelir', () => {
    const live = openFile('live2.db');
    migrate(live);
    const state = stateWith(order({ modelNo: 'A-12', note: 'iki\nsatir' }));
    createPersister(live, undefined, () => T0).flush(state);
    const backupPath = path.join(tmpDir, 'yedek2.db');
    writeBackupFile(live, backupPath, T1);
    const target = openFile('hedef2.db');
    migrate(target);
    restoreFromFile(target, backupPath, T1);
    expect(loadAll(target)).toStrictEqual(state);
  });
});

describe('yedek: kilit', () => {
  it('kilitli sipariş yedek -> geri yükle sonrası kilitli gelir', () => {
    const live = openFile('live.db');
    migrate(live);
    const state = stateWith(order({ lockedAt: T0 }));
    createPersister(live, undefined, () => T0).flush(state);

    const backupPath = path.join(tmpDir, 'yedek.db');
    writeBackupFile(live, backupPath, T1);

    const target = openFile('hedef.db');
    migrate(target);
    restoreFromFile(target, backupPath, T1);

    expect(loadAll(target)).toStrictEqual(state);
    expect(loadAll(target).orders[0].lockedAt).toBe(T0);
  });

  it('v4 yedeği v5 uygulamaya açık (kilitsiz) geri yüklenir; kapora/iskonto yerinde', () => {
    const v4 = openFile('v4yedek.db');
    for (let index = 0; index < 4; index += 1) v4.exec(MIGRATIONS[index]);
    v4.exec('PRAGMA user_version = 4');
    v4.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v4.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'A', T0, T0]);
    v4.run(
      'INSERT INTO orders (id, customer_id, number, status, order_date, discount, deposit, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ['o1', 'c1', 3, 'measuring', T0, 22348, 73500, T0],
    );
    v4.close();
    opened.pop();

    // Gerçek akıştaki gibi: önce inspectBackup adayı güncel şemaya migrate eder.
    const candidate = openNodeDb(path.join(tmpDir, 'v4yedek.db'));
    opened.push(candidate);
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    opened.pop();

    const target = openFile('hedef.db');
    migrate(target);
    restoreFromFile(target, path.join(tmpDir, 'v4yedek.db'), T1);

    const restored = loadAll(target).orders[0];
    expect(restored.number).toBe(3);
    expect(restored.discount).toBe(22348);
    expect(restored.deposit).toBe(73500);
    expect(restored.lockedAt).toBeNull();
  });
});
