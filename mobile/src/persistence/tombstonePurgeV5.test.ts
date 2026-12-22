import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import { TOMBSTONE_PURGE } from './applyRowOps';
import { inspectBackup, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { migrate } from './migrations';
import { getAppDb, resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize V5: silinmiş satırlarda serbest metin kalmaz (oda adı, notlar, aksesuar adı, model no).
jest.mock('./expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const BOX = 412;
const T0 = '2026-11-04T08:00:00.000Z';

const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();

const SECRETS = {
  room: 'Gizli-Oda-Adi',
  windowNote: 'gizli-pencere-notu',
  segmentNote: 'gizli-parca-notu',
  layerNote: 'gizli-perde-notu',
  item: 'Gizli-Aksesuar-Adi',
  model: 'gizli-model-no',
};
const ALL = Object.values(SECRETS);

let tmpDir: string;
let opened: Db[];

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

function dump(db: Db): string {
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  return tables.map((t) => JSON.stringify(db.all<Record<string, SqlValue>>(`SELECT * FROM ${t.name}`))).join('\n');
}

/** Müşteri + sipariş (model no, aksesuar) + oda + pencere (not, parça notu, perde notu). */
function buildTree() {
  const customerId = cs().addCustomer({ name: 'Ayşe', phone: '1', address: 'x' })!;
  const orderId = ms().createOrder(customerId);
  ms().addRoom();
  const roomId = ms().rooms[0].id;
  ms().renameRoom(roomId, SECRETS.room);
  ms().addWindow(BOX);
  const win = ms().rooms[0].windows[0];
  ms().addTul(win.id);
  const layerId = ms().rooms[0].windows[0].productLayers[0].id;
  ms().setNote(win.id, { kind: 'window' }, SECRETS.windowNote);
  ms().setNote(win.id, { kind: 'segment', segmentId: win.widthSegments[0].id }, SECRETS.segmentNote);
  ms().setNote(win.id, { kind: 'product', layerId }, SECRETS.layerNote);
  ms().addOrderItem(orderId, { name: SECRETS.item, quantity: 1, unit: 'adet', unitPrice: 100 });
  useMeasurementStore.setState((state) => ({ orders: state.orders.map((order) => (order.id === orderId ? { ...order, modelNo: SECRETS.model } : order)) }));
  return { customerId, orderId, roomId, windowId: win.id, layerId };
}

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v5-'));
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

function open(): Db {
  const db = openNodeDb(path.join(tmpDir, 'live.db'));
  opened.push(db);
  migrate(db);
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
  return db;
}

describe('silinmiş serbest metin temizliği (V5)', () => {
  it('eşleme: serbest metin sütunları listede; NOT NULL olanlar boş metin', () => {
    expect(TOMBSTONE_PURGE.rooms).toEqual({ name: '' });
    expect(TOMBSTONE_PURGE.order_items).toEqual({ name: '' });
    expect(TOMBSTONE_PURGE.windows).toEqual({ note: null });
    expect(TOMBSTONE_PURGE.width_segments).toEqual({ note: null });
    expect(TOMBSTONE_PURGE.product_layers).toEqual({ note: null });
    expect(TOMBSTONE_PURGE.orders).toMatchObject({ model_no: null, note: null, payment_terms: null });
  });

  it('canlıyken değerler satırda durur; sipariş silinince ham dökümde hiçbiri kalmaz', () => {
    const db = open();
    const { orderId } = buildTree();
    const live = dump(db);
    for (const secret of ALL) expect(live).toContain(secret);

    expect(ms().deleteOrder(orderId)).toBe(true);
    const gone = dump(db);
    for (const secret of ALL) expect(gone).not.toContain(secret);
    expect(getAppDb().all<Record<string, SqlValue>>('SELECT deleted, name FROM rooms')[0]).toMatchObject({ deleted: 1, name: '' });
    expect(getAppDb().all<Record<string, SqlValue>>('SELECT deleted, name FROM order_items')[0]).toMatchObject({ deleted: 1, name: '' });
    expect(getAppDb().all<Record<string, SqlValue>>('SELECT deleted, model_no FROM orders')[0]).toMatchObject({ deleted: 1, model_no: null });
  });

  it('yalnız oda silinince: oda adı ve pencere/parça/perde notları temizlenir; sipariş canlı, model no ve aksesuar kalır', () => {
    const db = open();
    const { roomId } = buildTree();
    ms().removeRoom(roomId);
    const text = dump(db);
    for (const secret of [SECRETS.room, SECRETS.windowNote, SECRETS.segmentNote, SECRETS.layerNote]) expect(text).not.toContain(secret);
    expect(text).toContain(SECRETS.model);
    expect(text).toContain(SECRETS.item);
  });

  it('yalnız pencere silinince: pencere, parça ve perde notları gider; oda adı canlı kalır', () => {
    const db = open();
    const { windowId } = buildTree();
    ms().removeWindow(windowId);
    const text = dump(db);
    for (const secret of [SECRETS.windowNote, SECRETS.segmentNote, SECRETS.layerNote]) expect(text).not.toContain(secret);
    expect(text).toContain(SECRETS.room);
  });

  it('aksesuar silinince adı gider; canlı kalemler ve diğer canlı satırlar dokunulmaz', () => {
    const db = open();
    const { orderId } = buildTree();
    const keepId = ms().addOrderItem(orderId, { name: 'Canli-Aksesuar', quantity: 2, unit: 'adet', unitPrice: 5 })!;
    const goneId = ms().orders[0].items.find((item) => item.name === SECRETS.item)!.id;
    ms().removeOrderItem(orderId, goneId);
    const text = dump(db);
    expect(text).not.toContain(SECRETS.item);
    expect(text).toContain('Canli-Aksesuar');
    expect(ms().orders[0].items.map((item) => item.id)).toEqual([keepId]);
    // Canlı sütunlar tam: oda adı, notlar, model no yerinde.
    for (const secret of [SECRETS.room, SECRETS.windowNote, SECRETS.segmentNote, SECRETS.layerNote, SECRETS.model]) expect(text).toContain(secret);
  });

  it('geri al: silinen pencere dirilince notları geri gelir (upsert bütün sütunları yazar)', () => {
    const db = open();
    const { windowId, layerId } = buildTree();
    ms().removeWindow(windowId);
    expect(dump(db)).not.toContain(SECRETS.windowNote);
    ms().undo();
    const text = dump(db);
    for (const secret of [SECRETS.windowNote, SECRETS.segmentNote, SECRETS.layerNote]) expect(text).toContain(secret);
    const loaded = loadAll(db).orders[0].rooms[0].windows[0];
    expect(loaded.id).toBe(windowId);
    expect(loaded.note).toBe(SECRETS.windowNote);
    expect(loaded.productLayers.find((layer) => layer.id === layerId)!.note).toBe(SECRETS.layerNote);
  });

  it('yedek dosyasında silinmiş serbest metin yok, canlı olan var', () => {
    open();
    const { orderId } = buildTree();
    // İkinci sipariş canlı kalır.
    const keepCustomer = cs().addCustomer({ name: 'Kalan', phone: '2', address: 'y' })!;
    ms().createOrder(keepCustomer);
    ms().addRoom();
    ms().renameRoom(ms().rooms[0].id, 'Canli-Oda');
    ms().deleteOrder(orderId);

    const target = path.join(tmpDir, 'yedek.db');
    writeBackupFile(getAppDb(), target, T0);
    const backup = openNodeDb(target);
    opened.push(backup);
    expect(inspectBackup(backup)).toMatchObject({ ok: true });
    const text = dump(backup);
    for (const secret of ALL) expect(text).not.toContain(secret);
    expect(text).toContain('Canli-Oda');
  });
});
