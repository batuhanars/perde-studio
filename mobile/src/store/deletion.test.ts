import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { buildFabricLabelMap, searchArchive } from '@shared/domain/archiveSearch';
import { buildContractSnapshot } from '@shared/domain/contract';
import type { Db } from '@shared/persistence/db';
import { loadAll } from '../persistence/loadAll';
import { migrate } from '../persistence/migrations';
import { resetPersistenceForTests, startPersistence } from '../persistence/startPersistence';
import { openNodeDb } from '../persistence/testing/nodeDb';
import { archiveCustomer } from './archiveCustomer';
import { useCatalogStore } from './catalogStore';
import { useCustomerStore } from './customerStore';
import { deleteCustomer } from './deleteCustomer';
import { useMeasurementStore } from './measurementStore';

// Teslim D-e/D-f: kurallar ve kalıcı silme (store farkı -> tombstone).
jest.mock('../persistence/expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const cs = () => useCustomerStore.getState();
const ms = () => useMeasurementStore.getState();
const BOX = 412;
const PERSON = { phone: '1', address: 'x' };
const SIG = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };
const T0 = new Date('2026-10-21T08:00:00.000Z');

let tmpDir: string;
let opened: Db[];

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

function fileDb(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

/** Odası, penceresi ve katmanları olan sipariş. */
function createFullOrder(customerId: string): string {
  const id = ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  const win = ms().rooms[0].windows[0].id;
  ms().addTul(win);
  ms().addMechanical(win, 'stor');
  ms().addOrderItem(id, { name: 'Kornis', quantity: 1, unit: 'adet', unitPrice: null });
  return id;
}

function signOrder(orderId: string): void {
  ms().lockOrder(orderId, T0.toISOString());
  const order = ms().orders.find((o) => o.id === orderId)!;
  const snapshot = buildContractSnapshot({
    order,
    customer: { name: 'X', address: null, phone: null },
    shop: useCatalogStore.getState().settings,
    clauses: [],
    fabrics: [],
    pleatTypes: [],
  });
  expect(ms().signContract(orderId, 'seller', SIG, snapshot, T0.toISOString())).toBe(true);
}

function count(db: Db, table: string, deleted: 0 | 1, idColumn = 'id', ids?: string[]): number {
  const where = ids === undefined ? '' : ` AND ${idColumn} IN (${ids.map(() => '?').join(',')})`;
  return db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted = ?${where}`, [deleted, ...(ids ?? [])])[0].n;
}

beforeEach(() => {
  resetPersistenceForTests();
  resetStores();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-del-'));
  opened = [];
});
afterEach(() => {
  resetPersistenceForTests();
  for (const db of opened) {
    try {
      db.close();
    } catch {
      // zaten kapali
    }
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('deleteOrder', () => {
  it('aktif ve arşivli sipariş silinir', () => {
    const customerId = cs().addCustomer({ name: 'Ali', ...PERSON })!;
    const orderId = ms().createOrder(customerId);
    expect(ms().deleteOrder(orderId)).toBe(true);
    expect(ms().orders).toHaveLength(0);
    expect(ms().deleteOrder(orderId)).toBe(false); // artık yok
    const archivedId = ms().createOrder(customerId);
    ms().archiveOrders([archivedId], T0.toISOString());
    expect(ms().deleteOrder(archivedId)).toBe(true);
  });

  it('imzalı sipariş arşivlemeden de silinir (Teslim S1b); numara geri verilmez', () => {
    const customerId = cs().addCustomer({ name: 'Ali', ...PERSON })!;
    const orderId = createFullOrder(customerId);
    signOrder(orderId);
    const number = ms().orders[0].number;
    expect(ms().deleteOrder(orderId)).toBe(true);
    expect(ms().orders).toHaveLength(0);
    const next = ms().createOrder(customerId);
    expect(ms().orders.find((o) => o.id === next)!.number).toBeGreaterThan(number);
  });
});

describe('deleteCustomer', () => {
  it('aktif müşteri de silinir (Teslim S1b); olmayan id false', () => {
    const id = cs().addCustomer({ name: 'Ali', ...PERSON })!;
    createFullOrder(id);
    expect(deleteCustomer(id)).toBe(true);
    expect(cs().customers).toHaveLength(0);
    expect(ms().orders).toHaveLength(0);
    expect(deleteCustomer(id)).toBe(false);
  });

  it('siparişlerinden biri imzalı olsa da silinir (Teslim S1)', () => {
    const id = cs().addCustomer({ name: 'Ali', ...PERSON })!;
    const signed = createFullOrder(id);
    createFullOrder(id);
    signOrder(signed);
    archiveCustomer(id, T0);
    expect(deleteCustomer(id)).toBe(true);
    expect(cs().customers).toHaveLength(0);
    expect(ms().orders).toHaveLength(0);
  });

  it('müşteri, siparişleri ve çocuk satırlar deleted = 1; yeniden açılışta ve aramada yok; başka müşteri sağlam', () => {
    const db = fileDb('a.db');
    migrate(db);
    startPersistence({ openDb: () => db });

    const gone = cs().addCustomer({ name: 'Silinecek', ...PERSON })!;
    const goneOrders = [createFullOrder(gone), createFullOrder(gone)];
    const keep = cs().addCustomer({ name: 'Kalacak', ...PERSON })!;
    const keepOrder = createFullOrder(keep);
    expect(count(db, 'rooms', 0)).toBe(3);

    archiveCustomer(gone, T0);
    expect(deleteCustomer(gone)).toBe(true);

    expect(cs().customers.map((c) => c.id)).toEqual([keep]);
    expect(ms().orders.map((o) => o.id)).toEqual([keepOrder]);

    // Silinen müşteri ve siparişleri: tombstone.
    expect(count(db, 'customers', 1, 'id', [gone])).toBe(1);
    expect(count(db, 'orders', 1, 'id', goneOrders)).toBe(2);
    // Çocuk satırlar: silinen siparişlere bağlı canlı satır kalmadı, kalan müşterininkiler canlı.
    for (const table of ['rooms', 'order_items']) {
      expect(count(db, table, 1, 'order_id', goneOrders)).toBe(2);
      expect(count(db, table, 0, 'order_id', goneOrders)).toBe(0);
      expect(count(db, table, 0, 'order_id', [keepOrder])).toBe(1);
    }
    expect(count(db, 'windows', 0)).toBe(1);
    expect(count(db, 'windows', 1)).toBe(2);
    expect(count(db, 'product_layers', 0)).toBe(2);
    expect(count(db, 'product_layers', 1)).toBe(4);
    expect(count(db, 'customers', 0)).toBe(1);
    expect(count(db, 'orders', 0)).toBe(1);

    // Yeniden açılış: yok.
    const reloaded = loadAll(db);
    expect(reloaded.customers.map((c) => c.id)).toEqual([keep]);
    expect(reloaded.orders.map((o) => o.id)).toEqual([keepOrder]);

    // Arama dizini: ne aktif ne arşiv görünümünde.
    const input = { customers: cs().customers, orders: ms().orders, fabricLabels: buildFabricLabelMap([]), range: null };
    for (const view of ['all', 'archived'] as const) {
      expect(searchArchive({ ...input, query: 'Silinecek', view }).isEmpty).toBe(true);
    }
  });
});
