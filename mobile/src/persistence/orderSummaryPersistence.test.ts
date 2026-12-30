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
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-ozet-'));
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

function summaryOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: T0,
    deliveryDate: '2026-11-03',
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: 22348,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: 73500,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [
      { id: 'i1', name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250, supplyStatus: 'not_ordered', supplyOrderedAt: null },
      { id: 'i2', name: 'Halka', quantity: null, unit: 'adet', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null },
    ],
    rooms: [],
    ...overrides,
  };
}

describe('iskonto, kapora, teslim tarihi ve kalemlerin kalıcılığı', () => {
  it('yaz -> yükle aynı döner; null iskonto/kapora null kalır, 0 yazılırsa 0', () => {
    const db = openFile('a.db');
    migrate(db);
    const state = stateWith(summaryOrder());
    expect(createPersister(db, undefined, () => T0).flush(state)).toEqual({ status: 'written' });
    expect(loadAll(db)).toStrictEqual(state);

    const nulls = stateWith(summaryOrder({ discount: null, deposit: null, deliveryDate: null, items: [] }));
    const persister = createPersister(db, loadAll(db), () => T1);
    persister.flush(nulls);
    const loaded = loadAll(db).orders[0];
    expect(loaded.discount).toBeNull();
    expect(loaded.deposit).toBeNull();
    expect(loaded.deliveryDate).toBeNull();

    persister.flush(stateWith(summaryOrder({ discount: 0, deposit: 0, items: [] })));
    const zeros = loadAll(db).orders[0];
    expect(zeros.discount).toBe(0);
    expect(zeros.deposit).toBe(0);
  });

  it('iskonto böleni gidiş-dönüş: yazılır, yüklenir; yüzde ve tutar gibi null kalabilir', () => {
    const db = openFile('divisor.db');
    migrate(db);
    const persister = createPersister(db, undefined, () => T0);
    const withDivisor = stateWith(summaryOrder({ discount: null, discountDivisor: 1.2 }));
    persister.flush(withDivisor);
    expect(loadAll(db)).toStrictEqual(withDivisor);
    expect(db.all<{ discount_divisor: number | null }>('SELECT discount_divisor FROM order_prices')[0].discount_divisor).toBe(1.2);
    persister.flush(stateWith(summaryOrder({ discount: null, discountDivisor: null })));
    expect(loadAll(db).orders[0].discountDivisor).toBeNull();
  });

  it('kalem silme tombstone olur (deleted = 1), yükleme onu görmez; sıra korunur', () => {
    const db = openFile('b.db');
    migrate(db);
    const persister = createPersister(db, undefined, () => T0);
    persister.flush(stateWith(summaryOrder()));

    const withoutFirst = summaryOrder({ items: summaryOrder().items.slice(1) });
    persister.flush(stateWith(withoutFirst));

    expect(db.all<{ id: string; deleted: number }>('SELECT id, deleted FROM order_items ORDER BY id')).toEqual([
      { id: 'i1', deleted: 1 },
      { id: 'i2', deleted: 0 },
    ]);
    expect(loadAll(db).orders[0].items.map((item) => item.id)).toEqual(['i2']);
  });

  it('kalem sırası değişince sort_index güncellenir, yükleme yeni sırayı verir', () => {
    const db = openFile('c.db');
    migrate(db);
    const persister = createPersister(db, undefined, () => T0);
    persister.flush(stateWith(summaryOrder()));

    const reordered = summaryOrder({ items: [...summaryOrder().items].reverse() });
    persister.flush(stateWith(reordered));
    expect(loadAll(db).orders[0].items.map((item) => item.id)).toEqual(['i2', 'i1']);
  });
});

describe('yedek: order_items ve yeni kolonlar', () => {
  it('v4 verisi -> yedek -> geri yükle -> aynı', () => {
    const live = openFile('live.db');
    migrate(live);
    const state = stateWith(summaryOrder());
    createPersister(live, undefined, () => T0).flush(state);

    const backupPath = path.join(tmpDir, 'yedek.db');
    writeBackupFile(live, backupPath, T1);

    const inspected = openNodeDb(backupPath);
    opened.push(inspected);
    expect(inspectBackup(inspected)).toMatchObject({ ok: true, snapshotAt: T1 });
    inspected.close();
    opened.pop();

    const target = openFile('hedef.db');
    migrate(target);
    restoreFromFile(target, backupPath, T1);

    expect(loadAll(target)).toStrictEqual(state);
  });

  it('v3 yedeği v4 uygulamaya geri yüklenir: yeni kolonlar NULL, order_items boş', () => {
    const v3 = openFile('v3yedek.db');
    for (let index = 0; index < 3; index += 1) v3.exec(MIGRATIONS[index]);
    v3.exec('PRAGMA user_version = 3');
    v3.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v3.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'A', T0, T0]);
    v3.run(
      'INSERT INTO orders (id, customer_id, number, status, order_date, delivery_date, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['o1', 'c1', 7, 'draft', T0, '2026-12-01', T0],
    );
    v3.close();
    opened.pop();

    const candidate = openNodeDb(path.join(tmpDir, 'v3yedek.db'));
    opened.push(candidate);
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    opened.pop();

    const target = openFile('hedef.db');
    migrate(target);
    restoreFromFile(target, path.join(tmpDir, 'v3yedek.db'), T1);

    const order = loadAll(target).orders[0];
    expect(order.number).toBe(7);
    expect(order.deliveryDate).toBe('2026-12-01');
    expect(order.discount).toBeNull();
    expect(order.deposit).toBeNull();
    expect(order.items).toEqual([]);
  });
});
