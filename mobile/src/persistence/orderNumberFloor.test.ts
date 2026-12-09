import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { restoreFromFile, writeBackupFile } from './backup';
import type { Db } from '@shared/persistence/db';
import { loadMaxOrderNumber } from './loadAll';
import { migrate } from './migrations';
import { reloadFromDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// Teslim D-b: silinen siparişin numarası geri verilmez (açılışta ve yedekten dönüşte de).
jest.mock('./expoDb', () => ({ openAppDb: () => { throw new Error('testte kullanılmaz'); } }));

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();
const AT = '2026-10-21T08:00:00.000Z';

function resetStores() {
  useCustomerStore.setState({ customers: [] });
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

let tmpDir: string;
let opened: Db[];

beforeEach(() => {
  resetPersistenceForTests();
  resetStores();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-floor-'));
  opened = [];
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

function openFileDb(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

/** Üç sipariş açar, sonuncuyu store'dan çıkarır (silme eyleminin store farkı). */
function createThreeAndDropLast(): void {
  const customerId = cs().addCustomer({ name: 'Ali', phone: '1', address: 'x' }) as string;
  ms().createOrder(customerId);
  ms().createOrder(customerId);
  ms().createOrder(customerId);
  expect(ms().orders.map((o) => o.number)).toEqual([1, 2, 3]);
  useMeasurementStore.setState({ orders: ms().orders.slice(0, 2) });
}

describe('sipariş numarası geri verilmez (D-b)', () => {
  it('aynı oturumda: 1, 2, 3 -> 3 silinir -> yeni sipariş 4', () => {
    const db = openFileDb('a.db');
    migrate(db);
    startPersistence({ openDb: () => db });
    createThreeAndDropLast();

    const customerId = cs().customers[0].id;
    const next = ms().createOrder(customerId);
    expect(ms().orders.find((o) => o.id === next)?.number).toBe(4);
  });

  it('tombstone satırı numarasıyla kalır; loadMaxOrderNumber silinmişleri sayar', () => {
    const db = openFileDb('b.db');
    migrate(db);
    startPersistence({ openDb: () => db });
    createThreeAndDropLast();

    expect(db.all<{ deleted: number }>('SELECT deleted FROM orders WHERE number = 3')[0].deleted).toBe(1);
    expect(loadMaxOrderNumber(db)).toBe(3);
  });

  it('uygulama yeniden açılınca (loadAll) da 4', () => {
    const db = openFileDb('c.db');
    migrate(db);
    startPersistence({ openDb: () => db });
    createThreeAndDropLast();

    resetPersistenceForTests();
    resetStores();
    startPersistence({ openDb: () => db });
    expect(ms().orders.map((o) => o.number)).toEqual([1, 2]);
    expect(ms().orderNumberFloor).toBe(3);

    const next = ms().createOrder(cs().customers[0].id);
    expect(ms().orders.find((o) => o.id === next)?.number).toBe(4);
  });

  it('yedekten geri yükleyince de 4 (tombstone yedekle gelir)', () => {
    const db = openFileDb('d.db');
    migrate(db);
    startPersistence({ openDb: () => db });
    createThreeAndDropLast();
    const backup = path.join(tmpDir, 'yedek.db');
    writeBackupFile(db, backup, AT);

    // Yedekten sonra oturum başka bir yöne gider; geri yükleme eski duruma döner.
    restoreFromFile(db, backup, AT);
    reloadFromDb();
    expect(ms().orders.map((o) => o.number)).toEqual([1, 2]);
    expect(ms().orderNumberFloor).toBe(3);

    const next = ms().createOrder(cs().customers[0].id);
    expect(ms().orders.find((o) => o.id === next)?.number).toBe(4);
  });
});
