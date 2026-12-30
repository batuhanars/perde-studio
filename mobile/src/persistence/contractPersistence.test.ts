import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildContractSnapshot } from '@shared/domain/contract';
import { defaultShopSettings } from '@shared/domain/catalog';
import type { Signature } from '@shared/domain/signature';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { MIGRATIONS, migrate } from './migrations';
import { getAppDb, reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// Bkz. startPersistence.test.ts: `expoDb` jest ortamında çözülmez, `openDb` hep verilir.
jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const BOX = 412;
const T0 = '2026-10-15T08:00:00.000Z';
const T1 = '2026-10-15T09:00:00.000Z';
const T2 = '2026-10-15T10:00:00.000Z';
const SIG: Signature = { width: 1000, height: 400, strokes: [[10.5, 20, 300, 20.2], [5, 5, 80, 90.1]] };

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();
const cat = () => useCatalogStore.getState();

let tmpDir: string;
let opened: Db[];
let orderId: string;

function resetStores() {
  useCustomerStore.setState({ customers: [] });
  useCatalogStore.setState({ brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings: defaultShopSettings() });
  useBackupStore.setState({ lastBackupAt: null });
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
}

function openFile(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

function startOn(db: Db): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
}

const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;

function snapshotNow() {
  return buildContractSnapshot({
    order: order(),
    customer: cs().customers[0],
    shop: cat().settings,
    clauses: cat().contractClauses,
    fabrics: cat().fabrics,
    pleatTypes: cat().pleatTypes,
  });
}

/** Müşteri, firma adı, bir madde, kilitli sipariş. */
function buildLockedOrder(): void {
  cat().setShopInfo({ name: 'Yıldırım Perde', address: 'Bursa', phone: '0224' });
  cat().addContractClause('Teslim 20 gündür.\nKapora iade edilmez.');
  const customerId = cs().addCustomer({ name: 'Kazım', phone: '1', address: 'x' })!;
  orderId = ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  const wid = ms().rooms[0].windows[0].id;
  ms().addTul(wid);
  ms().setOrderDeposit(orderId, 300);
  ms().lockOrder(orderId, T0);
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-sozlesme-'));
  opened = [];
  resetPersistenceForTests();
  resetStores();
});

afterEach(() => {
  resetPersistenceForTests();
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapalı
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('sözleşme kalıcılığı (Sözleşme + İmza C2)', () => {
  it('imzalar ve görüntü yazılır; yeniden açılışta (force-stop) birebir yerinde', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildLockedOrder();
    ms().signContract(orderId, 'customer', SIG, snapshotNow(), T1);
    ms().signContract(orderId, 'seller', { ...SIG, width: 900 }, snapshotNow(), T2);
    const contract = order().contract!;

    const rows = getAppDb().all<Record<string, unknown>>('SELECT * FROM order_contracts');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: orderId, order_id: orderId, deleted: 0, customer_signed_at: T1, seller_signed_at: T2 });

    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(order().contract).toStrictEqual(contract);
    expect(order().contract!.snapshot.document.clauses).toEqual(['Teslim 20 gündür.\nKapora iade edilmez.']);
  });

  it('(S-b) veritabanındaki imza JSON\'unda yalnız width, height, strokes var', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildLockedOrder();
    ms().signContract(orderId, 'customer', SIG, snapshotNow(), T1);

    const row = getAppDb().all<{ customer_signature: string; seller_signature: string | null }>(
      'SELECT customer_signature, seller_signature FROM order_contracts',
    )[0];
    expect(Object.keys(JSON.parse(row.customer_signature)).sort()).toEqual(['height', 'strokes', 'width']);
    expect(row.seller_signature).toBeNull();
  });

  it('kilit açılınca satır tombstone olur (yüklenmez); yeniden kilitle + imzala satırı diriltir', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildLockedOrder();
    ms().signContract(orderId, 'customer', SIG, snapshotNow(), T1);

    ms().unlockOrder(orderId);
    expect(getAppDb().all<{ deleted: number }>('SELECT deleted FROM order_contracts')).toEqual([{ deleted: 1 }]);
    expect(loadAll(getAppDb()).orders[0].contract).toBeNull();

    ms().lockOrder(orderId, T2);
    ms().signContract(orderId, 'seller', SIG, snapshotNow(), T2);
    expect(getAppDb().all<{ deleted: number }>('SELECT deleted FROM order_contracts')).toEqual([{ deleted: 0 }]);
    const loaded = loadAll(getAppDb()).orders[0].contract!;
    expect(loaded.customerSignature).toBeNull();
    expect(loaded.sellerSignedAt).toBe(T2);
  });

  it('yedek gidiş-dönüşü: imza ve görüntü geri gelir; yedekten sonraki imza geri yüklemede silinir', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    buildLockedOrder();
    ms().signContract(orderId, 'customer', SIG, snapshotNow(), T1);
    const saved = order().contract!;
    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(db, target, T1);

    ms().signContract(orderId, 'seller', SIG, snapshotNow(), T2);
    expect(order().contract!.sellerSignature).not.toBeNull();

    const candidate = openFile('yedek.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T1 });
    candidate.close();
    restoreFromFile(db, target, T1);
    reloadFromDb();

    expect(order().contract).toStrictEqual(saved);
  });

  it('v7 yedeği v8 uygulamaya açılır: sipariş ve madde yerinde, sözleşme yok', () => {
    const v7 = openFile('v7.db');
    for (let index = 0; index < 7; index += 1) v7.exec(MIGRATIONS[index]);
    v7.exec('PRAGMA user_version = 7');
    v7.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [T0]);
    v7.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'A', T0, T0]);
    v7.run('INSERT INTO orders (id, customer_id, number, status, order_date, locked_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      'o1',
      'c1',
      1,
      'measuring',
      T0,
      T0,
      T0,
    ]);
    v7.run('INSERT INTO contract_clauses (id, sort_index, text, updated_at) VALUES (?, ?, ?, ?)', ['k1', 0, 'Madde', T0]);
    v7.close();

    const live = openFile('live.db');
    migrate(live);
    startOn(live);
    const candidate = openFile('v7.db');
    expect(inspectBackup(candidate)).toMatchObject({ ok: true, snapshotAt: T0 });
    candidate.close();
    restoreFromFile(live, path.join(tmpDir, 'v7.db'), T0);
    reloadFromDb();

    // Boş, sözleşmesiz eski kilitli iş v32'de açılır (MT §8).
    expect(ms().orders[0].lockedAt).toBeNull();
    expect(ms().orders[0].contract).toBeNull();
    expect(cat().contractClauses).toHaveLength(1);
  });
});
