import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createMechanical, createRustik, createTul } from '@shared/domain/product';
import type { ProductLayer, Room } from '@shared/domain/types';
import { applyRowOps } from './applyRowOps';
import { inspectBackup, restoreFromFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { diffOrders } from './diff';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';
import { stripSync } from './testing/stripSync';

const NOW = '2026-11-04T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

function layerRows(db: Db): Row[] {
  return stripSync(withPrices<Row>(db, 'product_layers', 'ORDER BY id'));
}

/**
 * Tabletteki gerçek durumun küçük hali, v16 şemasında: açık sipariş (fon + fiyatlı tül, iki rustik
 * biri iki perdeye atanmış, zincirli stor dahil değil, seçenekli jaluzi ek kalemli, silinmiş plise),
 * kilitli sipariş (tül + atanmış rustik).
 */
function v16Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 16; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 16');

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-open', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-lock', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW, locked_at: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r-open', order_id: 'o-open', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'rooms', { id: 'r-lock', order_id: 'o-lock', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'wa', room_id: 'r-open', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'windows', { id: 'wb', room_id: 'r-lock', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'width_segments', { id: 'sa', window_id: 'wa', sort_index: 0, kind: 'glass', width: 180, updated_at: NOW });
  insert(db, 'fabrics', { id: 'f1', brand: 'Karaca', model: 'Valens', unit: 'mt', unit_price: 2850, created_at: NOW, updated_at: NOW });
  insert(db, 'pleat_types', { id: 'p1', sort_index: 0, name: '3 lü', ratio: 3, updated_at: NOW });

  const layer = (row: Row) => insert(db, 'product_layers', { updated_at: NOW, ...row });
  layer({ id: 'a-fon', window_id: 'wa', sort_index: 0, type: 'fon', side: 'left', width: 90, height: 250, fabric_id: 'f1', pleat_type_id: 'p1', quantity: 6.5, quantity_manual: 1, unit_price: 670 });
  layer({ id: 'a-tul', window_id: 'wa', sort_index: 1, type: 'tul', width: 364, fabric_id: 'f1', quantity: 9.71, unit_price: 670, note: 'tül notu' });
  layer({ id: 'a-rustik-1', window_id: 'wa', sort_index: 2, type: 'rustik', width: 364, fabric_id: 'f1', quantity: 3.64, unit_price: 450, quantity_unit: 'mt' });
  layer({ id: 'a-rustik-2', window_id: 'wa', sort_index: 3, type: 'rustik', quantity: 2, quantity_manual: 1, unit_price: 100, quantity_unit: 'adet' });
  layer({ id: 'a-stor', window_id: 'wa', sort_index: 4, type: 'stor', segment_id: 'sa', width: 120, height: 150, chain_side: 'right', included: 0, quantity: 1.8, unit_price: 900 });
  layer({ id: 'a-jaluzi', window_id: 'wa', sort_index: 5, type: 'jaluzi', segment_id: 'sa', width: 100, height: 120, options: '{"ribbon":true}', pair_id: 'pr', pair_part: 'upper', quantity: 1.2, unit_price: 500 });
  layer({ id: 'a-plise-deleted', window_id: 'wa', sort_index: 6, type: 'plise', segment_id: 'sa', deleted: 1 });
  layer({ id: 'b-tul', window_id: 'wb', sort_index: 0, type: 'tul', width: 200, quantity: 5, unit_price: 100 });
  layer({ id: 'b-rustik', window_id: 'wb', sort_index: 1, type: 'rustik', width: 200, quantity: 2, quantity_manual: 1, unit_price: 50, quantity_unit: 'mt' });
  insert(db, 'rustik_attachments', { id: 'a-fon', rustik_layer_id: 'a-rustik-1', updated_at: NOW });
  insert(db, 'rustik_attachments', { id: 'a-tul', rustik_layer_id: 'a-rustik-1', updated_at: NOW });
  insert(db, 'rustik_attachments', { id: 'b-tul', rustik_layer_id: 'b-rustik', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad1', layer_id: 'a-jaluzi', sort_index: 0, name: 'Motor', unit: 'adet', quantity: 1, unit_price: 1200, source: 'drive', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad2', layer_id: 'a-stor', sort_index: 0, name: 'Ek parça', unit: 'mt', quantity: 2.5, unit_price: null, source: 'manual', updated_at: NOW, deleted: 1 });
  return db;
}

describe('migration v17: katalogda serbest birim, quantity_unit CHECK (Teslim Revize R1)', () => {
  it('v16 -> v17: sürüm 17, satırlar, rustik birimi, atamalar ve ek kalemler aynen; FK ihlali yok', () => {
    const db = v16Db();
    const before = layerRows(db);
    const attachmentsBefore = db.all<Row>('SELECT * FROM rustik_attachments ORDER BY id');
    const addonsBefore = db.all<Row>('SELECT * FROM layer_addons ORDER BY id');
    expect(before).toHaveLength(9);
    expect(attachmentsBefore).toHaveLength(3);
    expect(addonsBefore).toHaveLength(2);
    const columnsBefore = db.all<{ name: string }>('PRAGMA table_info(product_layers)').map((column) => column.name);

    migrate(db);

    expect(readUserVersion(db)).toBe(34);
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    // Sütun kümesi ve sırası aynı, her satır birebir (silinmiş olanlar dahil).
    // `variant_id` v19'da sona eklenir (bu test tüm zinciri çalıştırır); gerisi aynı küme ve sıra, her satır birebir.
    // v27: `unit_price` `layer_prices`a taşındı, `order_id` eklendi (sütun kümesi bunlar dışında aynı).
    expect(db.all<{ name: string }>('PRAGMA table_info(product_layers)').map((column) => column.name).sort()).toEqual(
      [...columnsBefore.filter((name) => name !== 'unit_price'), 'variant_id', 'supply_status', 'supply_ordered_at', 'order_id', 'sync_pending', 'sync_rev', 'sync_changed_at'].sort(),
    );
    expect(layerRows(db).map(({ variant_id: _variantId, supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest)).toEqual(before);
    expect(layerRows(db).filter((row) => row.type === 'rustik').map((row) => [row.id, row.quantity_unit])).toEqual([
      ['a-rustik-1', 'mt'],
      ['a-rustik-2', 'adet'],
      ['b-rustik', 'mt'],
    ]);
    expect(layerRows(db).filter((row) => row.type !== 'rustik').every((row) => row.quantity_unit === null)).toBe(true);
    expect(stripSync(db.all<Row>('SELECT * FROM rustik_attachments ORDER BY id')).map(({ order_id: _orderId, ...rest }) => rest)).toEqual(attachmentsBefore);
    expect(stripSync(withPrices<Row>(db, 'layer_addons', 'ORDER BY id')).map(({ supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest)).toEqual(addonsBefore);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(db.all<{ foreign_keys: number }>('PRAGMA foreign_keys')[0].foreign_keys).toBe(1);
    // Geçici tablolar kalmaz, indeks yerinde.
    expect(db.all("SELECT name FROM sqlite_temp_master WHERE name LIKE '%_keep'")).toEqual([]);
    expect(
      db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'product_layers'").map((row) => row.name),
    ).toContain('idx_product_layers_window');
  });

  it('açık ve kilitli sipariş loadAll ile aynı: atamalar, dahil değil, zincir, fiyatlar, ek kalemler', () => {
    const db = v16Db();
    migrate(db);

    const state = loadAll(db);
    const open = state.orders.find((order) => order.id === 'o-open')!;
    const layers = open.rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.id)).toEqual(['a-fon', 'a-tul', 'a-rustik-1', 'a-rustik-2', 'a-stor', 'a-jaluzi']);
    const rustik1 = layers.find((layer) => layer.id === 'a-rustik-1')!;
    expect(rustik1.type === 'rustik' && rustik1.attachedLayerIds).toEqual(['a-fon', 'a-tul']);
    expect(rustik1.pricing.unit).toBe('mt');
    expect(layers.find((layer) => layer.id === 'a-rustik-2')!.pricing).toMatchObject({ unit: 'adet', quantity: 2 });
    // Rustik dışında birim alanı yok (varsayılan birim).
    for (const id of ['a-fon', 'a-tul', 'a-stor', 'a-jaluzi']) {
      expect(layers.find((layer) => layer.id === id)!.pricing).not.toHaveProperty('unit');
    }
    expect(layers.find((layer) => layer.id === 'a-stor')).toMatchObject({ included: false, chainSide: 'right' });
    expect(layers.find((layer) => layer.id === 'a-jaluzi')!.addons).toEqual([
      { id: 'ad1', name: 'Motor', unit: 'adet', quantity: 1, unitPrice: 1200, source: 'drive', supplyStatus: 'not_ordered', supplyOrderedAt: null },
    ]);

    const locked = state.orders.find((order) => order.id === 'o-lock')!;
    // Fiyatı eksik eski kilitli iş v32'de açık işe döner (MT §8).
    expect(locked.lockedAt).toBeNull();
    const lockedLayers = locked.rooms[0].windows[0].productLayers;
    expect(lockedLayers.map((layer) => layer.id)).toEqual(['b-tul', 'b-rustik']);
    expect(lockedLayers[0].pricing).toMatchObject({ quantity: 5, unitPrice: 100 });
    const lockedRustik = lockedLayers[1];
    expect(lockedRustik.type === 'rustik' && lockedRustik.attachedLayerIds).toEqual(['b-tul']);
  });

  it('CHECK: quantity_unit mt, m2, adet ya da NULL yazılır; başka değer reddedilir; eski kısıtlar sürer', () => {
    const db = v16Db();
    migrate(db);
    for (const unit of ['mt', 'm2', 'adet', null]) {
      expect(() => db.run("UPDATE product_layers SET quantity_unit = ? WHERE id = 'a-tul'", [unit])).not.toThrow();
    }
    expect(() => db.run("UPDATE product_layers SET quantity_unit = 'kg' WHERE id = 'a-tul'", [])).toThrow();
    expect(() => db.run("UPDATE product_layers SET quantity_unit = 'm²' WHERE id = 'a-tul'", [])).toThrow();

    const base = { updated_at: NOW, window_id: 'wa', order_id: 'o-open', sort_index: 20 };
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-type', type: 'kornis' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-fon', type: 'fon' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-chain', type: 'tul', chain_side: 'left' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'bad-part', type: 'plise', pair_id: 'x', pair_part: 'middle' })).toThrow();
    expect(() => insert(db, 'product_layers', { ...base, id: 'ok-m2', type: 'tul', quantity_unit: 'm2' })).not.toThrow();
  });

  it('FK gerçekten uygulanıyor: olmayan katmana ek kalem ve atama reddedilir', () => {
    const db = v16Db();
    migrate(db);
    expect(() =>
      insert(db, 'layer_addons', { id: 'x', layer_id: 'yok', order_id: 'o-open', sort_index: 0, name: 'Motor', unit: 'adet', source: 'drive', updated_at: NOW }),
    ).toThrow();
    expect(() => insert(db, 'rustik_attachments', { id: 'yok', rustik_layer_id: 'a-rustik-1', order_id: 'o-open', updated_at: NOW })).toThrow();
  });

  it('ikinci migrate no-op, veri yerinde', () => {
    const db = v16Db();
    migrate(db);
    const first = layerRows(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(layerRows(db)).toEqual(first);
  });

  it('boş veritabanından (v1 -> v17) kurulur', () => {
    const db = openNodeDb();
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
  });

  it('kalıcılık gidiş-dönüşü: varsayılan birim (alan yok, NULL), farklı birim (tül m², stor mt, jaluzi adet), rustik mt/adet', () => {
    const db = openNodeDb();
    migrate(db);
    insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });

    const tulDefault = createTul();
    const tulBase = createTul();
    const tulM2: ProductLayer = { ...tulBase, pricing: { ...tulBase.pricing, unit: 'm2', quantity: 4, quantityManual: true, unitPrice: 300 } };
    const jaluzi = createMechanical('jaluzi');
    const jaluziAdet: ProductLayer = { ...jaluzi, pricing: { ...jaluzi.pricing, unit: 'adet', quantity: 2, quantityManual: true, unitPrice: 800 } };
    const jaluziDefault = createMechanical('jaluzi');
    const stor = createMechanical('stor');
    const storMt: ProductLayer = { ...stor, pricing: { ...stor.pricing, unit: 'mt', quantity: 3, quantityManual: true } };
    const rustikMt = createRustik([]);
    const rustikMtLayer: ProductLayer = { ...rustikMt, pricing: { ...rustikMt.pricing, unit: 'mt' } };
    const rustikAdet = createRustik([]);
    const rustikAdetLayer: ProductLayer = { ...rustikAdet, pricing: { ...rustikAdet.pricing, unit: 'adet', quantity: 2, quantityManual: true } };
    const layers: ProductLayer[] = [tulDefault, tulM2, jaluziAdet, jaluziDefault, storMt, rustikMtLayer, rustikAdetLayer];
    const room: Room = {
      id: 'r1',
      sortIndex: 0,
      name: 'Salon',
      windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }],
    };
    const order = {
      id: 'o1', customerId: 'c1', number: 1, status: 'measuring' as const, orderDate: NOW, deliveryDate: null, modelNo: null, note: null,
      archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null, depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [room],
    };

    applyRowOps(db, diffOrders([], [order]), NOW);
    const loaded = loadAll(db).orders[0].rooms[0].windows[0].productLayers;
    expect(loaded.map((layer) => layer.pricing)).toEqual(layers.map((layer) => layer.pricing));
    expect(loaded.map((layer) => layer.pricing.unit)).toEqual([undefined, 'm2', 'adet', undefined, 'mt', 'mt', 'adet']);

    const stored = db.all<{ quantity_unit: string | null }>('SELECT quantity_unit FROM product_layers ORDER BY sort_index');
    expect(stored.map((row) => row.quantity_unit)).toEqual([null, 'm2', 'adet', null, 'mt', 'mt', 'adet']);

    // Birim kalkınca (varsayılana dönüş) satır NULL yazılır.
    const reset: ProductLayer = { ...tulM2, pricing: { ...tulM2.pricing, unit: undefined } };
    const changed: Room = {
      ...room,
      windows: [{ ...room.windows[0], productLayers: layers.map((layer) => (layer.id === tulM2.id ? reset : layer)) }],
    };
    const ops = diffOrders([order], [{ ...order, rooms: [changed] }]);
    expect(ops.length).toBeGreaterThan(0);
    applyRowOps(db, ops, NOW);
    expect(db.all<{ quantity_unit: string | null }>('SELECT quantity_unit FROM product_layers WHERE id = ?', [tulM2.id])[0].quantity_unit).toBeNull();
  });

  describe('yedekten geri yükleme', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v17-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('v16 yedeği incelenince v17ye çıkar, geri yüklenince rustik atamaları, ek kalemler ve eski sütunlar yerinde', () => {
      const file = path.join(tmpDir, 'yedek-v16.db');
      const candidate = openNodeDb(file);
      for (let index = 0; index < 16; index += 1) candidate.exec(MIGRATIONS[index]);
      candidate.exec('PRAGMA user_version = 16');
      candidate.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
      insert(candidate, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
      insert(candidate, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
      insert(candidate, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
      insert(candidate, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
      insert(candidate, 'product_layers', { id: 'tul1', window_id: 'w1', sort_index: 0, type: 'tul', width: 300, quantity: 9, unit_price: 100, updated_at: NOW });
      insert(candidate, 'product_layers', { id: 'rus1', window_id: 'w1', sort_index: 1, type: 'rustik', width: 300, quantity_unit: 'adet', quantity: 2, updated_at: NOW });
      insert(candidate, 'rustik_attachments', { id: 'tul1', rustik_layer_id: 'rus1', updated_at: NOW });
      insert(candidate, 'layer_addons', { id: 'ad1', layer_id: 'tul1', sort_index: 0, name: 'Ek', unit: 'mt', quantity: 1, unit_price: 5, source: 'manual', updated_at: NOW });

      expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);

      const layers = loadAll(live).orders[0].rooms[0].windows[0].productLayers;
      expect(layers.map((layer) => layer.id)).toEqual(['tul1', 'rus1']);
      expect(layers[0].pricing).toMatchObject({ quantity: 9, unitPrice: 100 });
      expect(layers[0].pricing).not.toHaveProperty('unit');
      expect(layers[0].addons).toHaveLength(1);
      const rustik = layers[1];
      expect(rustik.type === 'rustik' && rustik.attachedLayerIds).toEqual(['tul1']);
      expect(rustik.pricing).toMatchObject({ unit: 'adet', quantity: 2 });
      expect(live.all('PRAGMA foreign_key_check')).toEqual([]);
    });
  });
});
