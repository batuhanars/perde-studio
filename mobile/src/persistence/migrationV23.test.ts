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

// Teslim Revize AN: migration v23 (tür farkı kalemi `source: 'variant'`, `product_variants.option_key`, jaluzi tür fiyatı boşalır).

const NOW = '2026-11-07T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v22 şemasında küçük bir tablet durumu: jaluzi türleri (fiyatlı), sipariş, katman (türle ezilmiş fiyat), ek kalemler. */
function fillV22(db: Db): void {
  for (let index = 0; index < 22; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 22');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'product_variants', { id: 'v1', product_type: 'jaluzi', sort_index: 0, name: 'Ahşap 25 mm', unit: 'mt', unit_price: 950, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l1', window_id: 'w1', sort_index: 0, type: 'jaluzi', width: 100, height: 120, variant_id: 'v1', unit_price: 950, quantity: 1.2, updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad1', layer_id: 'l1', sort_index: 0, name: 'Motor', unit: 'adet', quantity: 1, unit_price: 1200, source: 'drive', supply_status: 'ordered', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad2', layer_id: 'l1', sort_index: 1, name: 'Bordür', unit: 'adet', quantity: 1, unit_price: null, source: 'option', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad3', layer_id: 'l1', sort_index: 2, name: 'Korniş', unit: 'mt', quantity: 2, unit_price: 80, source: 'manual', updated_at: NOW });
}

function v22Db(): Db {
  const db = openNodeDb();
  fillV22(db);
  return db;
}

describe('migration v23 (Teslim Revize AN)', () => {
  it('sürüm 23; eski kalemler (kaynak, durum, sıra) korunur, indeks yerinde', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const db = v22Db();
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all<Row>('SELECT a.id, a.source, a.supply_status, a.sort_index, ap.unit_price FROM layer_addons a LEFT JOIN addon_prices ap ON ap.id = a.id ORDER BY a.sort_index')).toEqual([
      { id: 'ad1', source: 'drive', supply_status: 'ordered', sort_index: 0, unit_price: 1200 },
      { id: 'ad2', source: 'option', supply_status: 'not_ordered', sort_index: 1, unit_price: null },
      { id: 'ad3', source: 'manual', supply_status: 'not_ordered', sort_index: 2, unit_price: 80 },
    ]);
    expect(db.all<Row>("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_layer_addons_layer'")).toHaveLength(1);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('variant kaynaklı kalem yazılıp okunur; bilinmeyen kaynak hâlâ reddedilir', () => {
    const db = v22Db();
    migrate(db);
    insert(db, 'layer_addons', { id: 'ad4', layer_id: 'l1', order_id: 'o1', sort_index: 3, name: 'Ahşap 25 mm', unit: 'm2', quantity: 1.2, source: 'variant', updated_at: NOW });
    insert(db, 'addon_prices', { id: 'ad4', order_id: 'o1', unit_price: 500, updated_at: NOW });
    expect(loadAll(db).orders[0].rooms[0].windows[0].productLayers[0].addons.map((addon) => addon.source)).toEqual(['drive', 'option', 'manual', 'variant']);
    expect(() => insert(db, 'layer_addons', { id: 'ad5', layer_id: 'l1', order_id: 'o1', sort_index: 4, name: 'X', unit: 'm2', source: 'baska', updated_at: NOW })).toThrow();
  });

  it('jaluzi tür fiyatı NULL, ad/birim aynı; option_key NULL; katmandaki fiyat ve variant_id dokunulmaz', () => {
    const db = v22Db();
    insert(db, 'product_variants', { id: 'v2', product_type: 'stor', sort_index: 1, name: 'Başka', unit: 'm2', unit_price: 300, updated_at: NOW });
    migrate(db);
    expect(db.all<Row>('SELECT v.id, v.name, v.unit, vp.unit_price, v.option_key FROM product_variants v LEFT JOIN variant_prices vp ON vp.id = v.id ORDER BY v.id')).toEqual([
      { id: 'v1', name: 'Ahşap 25 mm', unit: 'mt', unit_price: null, option_key: null },
      { id: 'v2', name: 'Başka', unit: 'm2', unit_price: 300, option_key: null },
    ]);
    const layer = loadAll(db).orders[0].rooms[0].windows[0].productLayers[0];
    expect(layer.pricing).toMatchObject({ variantId: 'v1', unitPrice: 950 });
    // Eski sipariş dönüşmez: hiçbir katmana variant kalemi eklenmedi.
    expect(layer.addons.some((addon) => addon.source === 'variant')).toBe(false);
  });

  it('option_key gidiş-dönüş; ikinci migrate no-op', () => {
    const db = v22Db();
    migrate(db);
    insert(db, 'product_variants', { id: 'p1', product_type: 'plise', sort_index: 1, name: 'Slim', unit: 'adet', option_key: 'slim', updated_at: NOW });
    insert(db, 'variant_prices', { id: 'p1', unit_price: 400, updated_at: NOW });
    expect(loadAll(db).productVariants.find((variant) => variant.id === 'p1')).toMatchObject({ productType: 'plise', optionKey: 'slim', unit: 'adet', unitPrice: 400 });
    const snapshot = () => JSON.stringify([db.all('SELECT * FROM product_variants'), db.all('SELECT * FROM layer_addons')]);
    const first = snapshot();
    migrate(db);
    expect(snapshot()).toBe(first);
  });

  it('kalıcılık: variant kalem ve option_key yazılır, yüklenince aynı', () => {
    const db = openNodeDb();
    migrate(db);
    const persister = createPersister(db);
    const layer = {
      ...createTul(),
      id: 'l1',
      addons: [{ id: 'ad1', name: 'Slim', unit: 'adet' as const, quantity: 1, unitPrice: 400, source: 'variant' as const, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null }],
    };
    const order: Order = {
      id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: NOW, deliveryDate: null, modelNo: null, note: null, archivedAt: null,
      discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, deposit: null, depositMethod: null, payments: [], paymentTerms: null, lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null,
      items: [],
      rooms: [{ id: 'r1', sortIndex: 0, name: 'Salon', windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [layer], canvasPosition: { x: 0, y: 0 }, note: null }] }],
    };
    const customer = { id: 'c1', name: 'Ayşe', phone: null, address: null, createdAt: NOW, archivedAt: null };
    const productVariants = [{ id: 'p1', productType: 'plise' as const, sortIndex: 0, name: 'Slim', unit: 'adet' as const, unitPrice: 400, optionKey: 'slim', archivedAt: null }];
    const state = { customers: [customer], orders: [order], brands: [], fabrics: [], pleatTypes: [], productVariants, contractClauses: [], settings: defaultShopSettings() };
    expect(persister.flush(state).status).toBe('written');
    const loaded = loadAll(db);
    expect(loaded.productVariants).toEqual(productVariants);
    expect(loaded.orders[0].rooms[0].windows[0].productLayers[0].addons[0]).toMatchObject({ source: 'variant', name: 'Slim', unitPrice: 400 });
  });

  describe('yedekten geri yükleme', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v23-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('v22 yedeği incelenince migration\'dan geçip v23e çıkar (jaluzi fiyatı boşalır), geri yüklenince option_key NULL', () => {
      const file = path.join(tmpDir, 'yedek-v22.db');
      const candidate = openNodeDb(file);
      fillV22(candidate);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);
      const state = loadAll(live);
      expect(state.productVariants[0]).toMatchObject({ id: 'v1', unitPrice: null, optionKey: null });
      expect(state.orders[0].rooms[0].windows[0].productLayers[0].addons.map((addon) => addon.source)).toEqual(['drive', 'option', 'manual']);
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });
  });
});
