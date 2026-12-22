import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import { useBackupStore } from '../store/backupStore';
import { useCatalogStore } from '../store/catalogStore';
import { useCustomerStore } from '../store/customerStore';
import { useMeasurementStore } from '../store/measurementStore';
import type { Db, SqlValue } from '@shared/persistence/db';
import { migrate } from './migrations';
import { resetPersistenceForTests, startPersistence } from './startPersistence';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';

// Teslim Revize AH §3/§5: addLayerComponent mağaza davranışı (tek geri al adımı, kilit, kalıcılık).
jest.mock('./expoDb', () => ({
  openAppDb: () => {
    throw new Error('testte kullanılmaz');
  },
}));

const BOX = 412;
const ms = () => useMeasurementStore.getState();
const cs = () => useCustomerStore.getState();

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

function openFile(name: string): Db {
  const db = openNodeDb(path.join(tmpDir, name));
  opened.push(db);
  return db;
}

function startOn(db: Db): void {
  expect(startPersistence({ openDb: () => db, onSaveFailed: jest.fn() })).toEqual({ ok: true });
}

/** Sipariş + oda + pencere; pencere kimliği. */
function newWindow(): string {
  const customerId = cs().addCustomer({ name: 'Ayşe', phone: '1', address: 'x' })!;
  ms().createOrder(customerId);
  ms().addRoom();
  ms().addWindow(BOX);
  return ms().rooms[0].windows[0].id;
}

const layers = () => ms().rooms[0].windows[0].productLayers;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-ah-component-'));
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

describe('addLayerComponent', () => {
  it('tek geri al adımı: seçenek ve kalem birlikte döner', () => {
    const windowId = newWindow();
    ms().addMechanical(windowId, 'stor');
    const id = layers()[0].id;
    ms().addLayerComponent(windowId, id, 'motor', 'left', { label: 'Somfy', unit: 'adet', unitPrice: 1500 });
    expect(layers()[0].addons.map((a) => a.name)).toEqual(['Motor · Somfy']);
    ms().undo();
    expect(layers()[0].addons).toEqual([]);
    expect((layers()[0] as { options: { drive: { kind: unknown } } }).options.drive.kind).toBeNull();
  });

  it('uygunsuz hedef no-op: geçmişe boş adım girmez', () => {
    const windowId = newWindow();
    ms().addMechanical(windowId, 'stor');
    const before = ms().orders;
    ms().addLayerComponent(windowId, layers()[0].id, 'ribbon', null, null);
    expect(ms().orders).toBe(before);
  });

  it('kilitli sipariş yazmaz', () => {
    const windowId = newWindow();
    ms().addFon(windowId, 'left');
    ms().lockOrder(ms().selectedOrderId!, '2026-11-05T10:00:00.000Z');
    ms().addLayerComponent(windowId, layers()[0].id, 'gather', null, null);
    expect(layers()[0].addons).toEqual([]);
  });

  it('kalıcılık: kalem adı, kaynağı ve miktar gidiş-dönüş', () => {
    const db = openFile('live.db');
    migrate(db);
    startOn(db);
    const windowId = newWindow();
    ms().addFon(windowId, 'left');
    const id = layers()[0].id;
    ms().addLayerComponent(windowId, id, 'gather', null, { label: 'Pensli', unit: 'adet', unitPrice: 120 });
    const addon = layers()[0].addons[0];
    expect(withPrices<Record<string, SqlValue>>(db, 'layer_addons', 'WHERE id = ?', [addon.id])[0]).toMatchObject({
      source: 'option',
      name: 'Toplama · Pensli',
      quantity: 1,
      unit_price: 120,
      deleted: 0,
    });
    const ordersBefore = ms().orders;
    resetPersistenceForTests();
    resetStores();
    startOn(db);
    expect(ms().orders).toStrictEqual(ordersBefore);

    // Seçeneklerden kaldırma: kalem de gider.
    ms().selectOrder(ms().orders[0].id);
    ms().setLayerOptions(windowId, id, { gather: false });
    expect(layers()[0].addons).toEqual([]);
  });
});
