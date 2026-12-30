import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import type { Order } from '@shared/domain/order';
import { createTul } from '@shared/domain/product';
import { inspectBackup, restoreFromFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize AK: migration v22 (ürün durumu + teslim bildirimi günü).

const NOW = '2026-11-05T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v21 şemasında küçük bir tablet durumu: sipariş, tül, ek kalem, aksesuar, dolu ayar satırı. */
function fillV21(db: Db): void {
  for (let index = 0; index < 21; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 21');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, delivery_date: '2026-11-20', updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l1', window_id: 'w1', sort_index: 0, type: 'tul', width: 300, quantity: 9, unit_price: 100, updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad1', layer_id: 'l1', sort_index: 0, name: 'Motor', unit: 'adet', quantity: 1, unit_price: 1200, source: 'drive', updated_at: NOW });
  insert(db, 'order_items', { id: 'i1', order_id: 'o1', sort_index: 0, name: 'Korniş', quantity: 2, unit: 'mt', unit_price: 50, updated_at: NOW });
  insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 20, ribbon_spacing_cm: 40, updated_at: NOW });
}

function v21Db(): Db {
  const db = openNodeDb();
  fillV21(db);
  return db;
}

describe('migration v22 (Teslim Revize AK)', () => {
  it('sürüm 22; mevcut satırlar not_ordered, ayar NULL, veri korunur', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const db = v21Db();
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all<Row>('SELECT id, supply_status FROM product_layers')).toEqual([{ id: 'l1', supply_status: 'not_ordered' }]);
    expect(db.all<Row>('SELECT id, supply_status FROM layer_addons')).toEqual([{ id: 'ad1', supply_status: 'not_ordered' }]);
    expect(db.all<Row>('SELECT id, supply_status FROM order_items')).toEqual([{ id: 'i1', supply_status: 'not_ordered' }]);
    expect(db.all<Row>("SELECT fabric_allowance_cm, ribbon_spacing_cm, delivery_reminder_days FROM shop_settings WHERE id = 'shop'")).toEqual([
      { fabric_allowance_cm: 20, ribbon_spacing_cm: 40, delivery_reminder_days: null },
    ]);

    const state = loadAll(db);
    expect(state.settings).toMatchObject({ fabricAllowanceCm: 20, ribbonSpacingCm: 40, deliveryReminderDays: null });
    const order = state.orders[0];
    expect(order.deliveryDate).toBe('2026-11-20');
    expect(order.items[0]).toMatchObject({ name: 'Korniş', supplyStatus: 'not_ordered', supplyOrderedAt: null });
    const layer = order.rooms[0].windows[0].productLayers[0];
    expect(layer).toMatchObject({ supplyStatus: 'not_ordered', supplyOrderedAt: null });
    expect(layer.addons[0]).toMatchObject({ name: 'Motor', supplyStatus: 'not_ordered', supplyOrderedAt: null });
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('ikinci migrate no-op', () => {
    const db = v21Db();
    migrate(db);
    const snapshot = () => JSON.stringify([db.all('SELECT * FROM product_layers'), db.all('SELECT * FROM shop_settings')]);
    const first = snapshot();
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(snapshot()).toBe(first);
  });

  it('CHECK: geçersiz durum üç tabloda da reddedilir; gün ayarı eksi olamaz', () => {
    const db = v21Db();
    migrate(db);
    for (const table of ['product_layers', 'layer_addons', 'order_items']) {
      expect(() => db.run(`UPDATE ${table} SET supply_status = 'in_shop'`, [])).not.toThrow();
      expect(() => db.run(`UPDATE ${table} SET supply_status = 'teslim'`, [])).toThrow();
      expect(() => db.run(`UPDATE ${table} SET supply_status = NULL`, [])).toThrow();
    }
    expect(() => db.run("UPDATE shop_settings SET delivery_reminder_days = 0 WHERE id = 'shop'", [])).not.toThrow();
    expect(() => db.run("UPDATE shop_settings SET delivery_reminder_days = 3 WHERE id = 'shop'", [])).not.toThrow();
    expect(() => db.run("UPDATE shop_settings SET delivery_reminder_days = NULL WHERE id = 'shop'", [])).not.toThrow();
    expect(() => db.run("UPDATE shop_settings SET delivery_reminder_days = -1 WHERE id = 'shop'", [])).toThrow();
  });

  it('kalıcılık gidiş-dönüş: durumlar ve gün ayarı yazılır, yüklenir; diff yalnız değişen satırı yazar; boşaltınca NULL', () => {
    const db = openNodeDb();
    migrate(db);
    const persister = createPersister(db);
    const layer = {
      ...createTul(),
      id: 'l1',
      supplyStatus: 'in_production' as const, supplyOrderedAt: null,
      addons: [{ id: 'ad1', name: 'Motor', unit: 'adet' as const, quantity: 1, unitPrice: null, source: 'drive' as const, supplyStatus: 'ordered' as const, supplyOrderedAt: null }],
    };
    const order: Order = {
      id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: NOW, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
      discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, deposit: null, depositMethod: null, payments: [], paymentTerms: null, lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null,
      items: [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: null, supplyStatus: 'in_shop', supplyOrderedAt: null }],
      rooms: [{ id: 'r1', sortIndex: 0, name: 'Salon', windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [layer], canvasPosition: { x: 0, y: 0 }, note: null }] }],
    };
    const customer = { id: 'c1', name: 'Ayşe', phone: null, address: null, createdAt: NOW, archivedAt: null };
    const settings = { ...defaultShopSettings(), deliveryReminderDays: 2 };
    const state = { customers: [customer], orders: [order], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings };
    expect(persister.flush(state).status).toBe('written');

    const loaded = loadAll(db);
    expect(loaded.settings.deliveryReminderDays).toBe(2);
    expect(loaded.orders[0].items[0].supplyStatus).toBe('in_shop');
    const loadedLayer = loaded.orders[0].rooms[0].windows[0].productLayers[0];
    expect(loadedLayer.supplyStatus).toBe('in_production');
    expect(loadedLayer.addons[0].supplyStatus).toBe('ordered');

    // Yalnız aksesuarın durumu değişir: katman satırı aynı kalır.
    db.run("UPDATE product_layers SET updated_at = 'eski'", []);
    const changed = { ...order, items: [{ ...order.items[0], supplyStatus: 'ordered' as const, supplyOrderedAt: null }] };
    expect(persister.flush({ ...state, orders: [changed] }).status).toBe('written');
    expect(db.all<Row>('SELECT supply_status FROM order_items')).toEqual([{ supply_status: 'ordered' }]);
    expect(db.all<Row>('SELECT supply_status, updated_at FROM product_layers')).toEqual([{ supply_status: 'in_production', updated_at: 'eski' }]);

    expect(persister.flush({ ...state, orders: [changed], settings: { ...settings, deliveryReminderDays: null } }).status).toBe('written');
    expect(db.all<Row>("SELECT delivery_reminder_days FROM shop_settings WHERE id = 'shop'")).toEqual([{ delivery_reminder_days: null }]);
    expect(loadAll(db).settings.deliveryReminderDays).toBeNull();
  });

  describe('yedekten geri yükleme', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v22-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('v21 yedeği incelenince v22ye çıkar, geri yüklenince durumlar not_ordered', () => {
      const file = path.join(tmpDir, 'yedek-v21.db');
      const candidate = openNodeDb(file);
      fillV21(candidate);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);
      const order = loadAll(live).orders[0];
      expect(order.items[0].supplyStatus).toBe('not_ordered');
      expect(order.rooms[0].windows[0].productLayers[0].supplyStatus).toBe('not_ordered');
      expect(loadAll(live).settings.deliveryReminderDays).toBeNull();
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });
  });
});
