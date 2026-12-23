import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { defaultShopSettings } from '@shared/domain/catalog';
import { createTul } from '@shared/domain/product';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { createPersister } from './persister';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';
import { stripSync } from './testing/stripSync';

// Teslim Revize V: migration v19 (miktar kuralları, perde türü, süs kalemi kaynağı, silinmiş serbest metin).

const NOW = '2026-11-04T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** Her tablonun ham satır dökümü, tek metin. */
function dump(db: Db): string {
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  return tables.map((t) => `${t.name}:${JSON.stringify(db.all<Row>(`SELECT * FROM ${t.name} ORDER BY rowid`))}`).join('\n');
}

/** Tabletteki durumun küçük hali, v18 şemasında: canlı + silinmiş satırlar, ek kalemler, ayar satırı. */
function v18Db(file?: string): Db {
  const db = openNodeDb(file);
  for (let index = 0; index < 18; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 18');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-live', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, model_no: 'canli-model', updated_at: NOW });
  insert(db, 'orders', { id: 'o-gone', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW, model_no: 'gizli-model', updated_at: NOW, deleted: 1 });
  insert(db, 'rooms', { id: 'r-live', order_id: 'o-live', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'rooms', { id: 'r-gone', order_id: 'o-live', sort_index: 1, name: 'Gizli Oda', updated_at: NOW, deleted: 1 });
  insert(db, 'windows', { id: 'w-live', room_id: 'r-live', sort_index: 0, canvas_x: 0, canvas_y: 0, note: 'canli-pencere-notu', updated_at: NOW });
  insert(db, 'windows', { id: 'w-gone', room_id: 'r-live', sort_index: 1, canvas_x: 0, canvas_y: 0, note: 'gizli-pencere-notu', updated_at: NOW, deleted: 1 });
  insert(db, 'width_segments', { id: 's-live', window_id: 'w-live', sort_index: 0, kind: 'glass', width: 180, note: 'canli-parca-notu', updated_at: NOW });
  insert(db, 'width_segments', { id: 's-gone', window_id: 'w-live', sort_index: 1, kind: 'wall', width: 20, note: 'gizli-parca-notu', updated_at: NOW, deleted: 1 });
  insert(db, 'fabrics', { id: 'f1', brand: 'Karaca', model: 'Valens', unit: 'mt', unit_price: 2850, created_at: NOW, updated_at: NOW });
  insert(db, 'pleat_types', { id: 'p1', sort_index: 0, name: '3 lü', ratio: 3, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l-tul', window_id: 'w-live', sort_index: 0, type: 'tul', width: 364, note: 'canli-katman-notu', fabric_id: 'f1', pleat_type_id: 'p1', quantity: 9.71, unit_price: 670, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l-jaluzi', window_id: 'w-live', sort_index: 1, type: 'jaluzi', segment_id: 's-live', width: 100, height: 120, quantity: 1.2, unit_price: 500, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l-gone', window_id: 'w-live', sort_index: 2, type: 'stor', segment_id: 's-live', note: 'gizli-katman-notu', updated_at: NOW, deleted: 1 });
  insert(db, 'layer_addons', { id: 'ad-drive', layer_id: 'l-jaluzi', sort_index: 0, name: 'Motor · Şarjlı', unit: 'adet', quantity: 1, unit_price: 1200, source: 'drive', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad-manual', layer_id: 'l-jaluzi', sort_index: 1, name: 'Ek parça', unit: 'mt', quantity: 2.5, unit_price: null, source: 'manual', updated_at: NOW });
  insert(db, 'layer_addons', { id: 'ad-gone', layer_id: 'l-tul', sort_index: 0, name: 'Silinmiş kalem', unit: 'adet', quantity: 1, unit_price: 5, source: 'manual', updated_at: NOW, deleted: 1 });
  insert(db, 'order_items', { id: 'i-live', order_id: 'o-live', sort_index: 0, name: 'Canlı Aksesuar', quantity: 1, unit: 'adet', unit_price: 100, updated_at: NOW });
  insert(db, 'order_items', { id: 'i-gone', order_id: 'o-live', sort_index: 1, name: 'Gizli Aksesuar', quantity: 1, unit: 'adet', unit_price: 100, updated_at: NOW, deleted: 1 });
  insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 20, shop_name: 'Perde Evi', updated_at: NOW });
  return db;
}

describe('migration v19 (Teslim Revize V)', () => {
  it('sürüm 19; yeni ayar alanları null, tablo boş, mevcut satırlar ve FK sağlam', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(31);
    const db = v18Db();
    const layersBefore = db.all<Row>('SELECT * FROM product_layers ORDER BY id');
    const addonsBefore = db.all<Row>('SELECT * FROM layer_addons ORDER BY id');

    migrate(db);

    expect(readUserVersion(db)).toBe(31);
    expect(db.all<Row>("SELECT * FROM shop_settings WHERE id = 'shop'")[0]).toMatchObject({
      fabric_allowance_cm: 20,
      shop_name: 'Perde Evi',
      min_plise_m2: null,
      min_mechanical_m2: null,
      quantity_round_step: null,
    });
    expect(db.all('SELECT * FROM product_variants')).toEqual([]);
    // Katmanlar yeni sütun dışında aynen; variant_id hepsinde NULL.
    const layersAfter = stripSync(withPrices<Row>(db, 'product_layers', 'ORDER BY id'));
    expect(layersAfter.every((row) => row.variant_id === null)).toBe(true);
    // Yalnız silinmiş katmanın notu temizlenir (V5); gerisi birebir.
    expect(layersAfter.map(({ variant_id: _variant, discount_divisor: _divisor, supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest)).toEqual(
      layersBefore.map((row) => (row.deleted === 1 ? { ...row, note: null } : row)),
    );
    // Ek kalemler (silinmiş dahil) aynen, indeks yerinde.
    expect(stripSync(withPrices<Row>(db, 'layer_addons', 'ORDER BY id')).map(({ supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest)).toEqual(addonsBefore);
    expect(
      db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'layer_addons'").map((row) => row.name),
    ).toContain('idx_layer_addons_layer');
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(db.all<{ foreign_keys: number }>('PRAGMA foreign_keys')[0].foreign_keys).toBe(1);
    expect(db.all("SELECT name FROM sqlite_master WHERE name LIKE '%_new'")).toEqual([]);
  });

  it('ikinci migrate no-op', () => {
    const db = v18Db();
    migrate(db);
    const first = dump(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(31);
    expect(dump(db)).toBe(first);
  });

  it('CHECK: layer_addons.source option kabul eder, başka değer reddeder; ayar alanları > 0', () => {
    const db = v18Db();
    migrate(db);
    expect(() =>
      insert(db, 'layer_addons', { id: 'ad-opt', layer_id: 'l-tul', order_id: 'o-live', sort_index: 5, name: 'Bordür', unit: 'adet', quantity: 1, source: 'option', updated_at: NOW }),
    ).not.toThrow();
    expect(() =>
      insert(db, 'layer_addons', { id: 'ad-bad', layer_id: 'l-tul', order_id: 'o-live', sort_index: 6, name: 'x', unit: 'adet', quantity: 1, source: 'sihir', updated_at: NOW }),
    ).toThrow();
    for (const column of ['min_plise_m2', 'min_mechanical_m2', 'quantity_round_step']) {
      expect(() => db.run(`UPDATE shop_settings SET ${column} = ?`, [0.1])).not.toThrow();
      expect(() => db.run(`UPDATE shop_settings SET ${column} = ?`, [null])).not.toThrow();
      expect(() => db.run(`UPDATE shop_settings SET ${column} = ?`, [0])).toThrow();
      expect(() => db.run(`UPDATE shop_settings SET ${column} = ?`, [-1])).toThrow();
    }
  });

  it('FK: variant_id olmayan türe bağlanamaz, var olan türe bağlanır', () => {
    const db = v18Db();
    migrate(db);
    expect(() => db.run("UPDATE product_layers SET variant_id = 'yok' WHERE id = 'l-jaluzi'", [])).toThrow();
    insert(db, 'product_variants', { id: 'v1', product_type: 'jaluzi', sort_index: 0, name: 'Ahşap 25 mm', updated_at: NOW });
    expect(() => db.run("UPDATE product_layers SET variant_id = 'v1' WHERE id = 'l-jaluzi'", [])).not.toThrow();
  });

  it('silinmiş serbest metin temizlenir, canlı satır aynen kalır (V5)', () => {
    const db = v18Db();
    const liveTables = ['orders', 'rooms', 'windows', 'width_segments', 'product_layers', 'order_items'];
    const liveBefore = liveTables.map((table) => withPrices<Row>(db, table, 'WHERE deleted = 0 ORDER BY id'));

    migrate(db);

    expect(db.all<Row>("SELECT * FROM orders WHERE id = 'o-gone'")[0]).toMatchObject({ deleted: 1, model_no: null });
    expect(db.all<Row>("SELECT * FROM rooms WHERE id = 'r-gone'")[0]).toMatchObject({ deleted: 1, name: '' });
    expect(db.all<Row>("SELECT * FROM windows WHERE id = 'w-gone'")[0]).toMatchObject({ deleted: 1, note: null });
    expect(db.all<Row>("SELECT * FROM width_segments WHERE id = 's-gone'")[0]).toMatchObject({ deleted: 1, note: null });
    expect(db.all<Row>("SELECT * FROM product_layers WHERE id = 'l-gone'")[0]).toMatchObject({ deleted: 1, note: null });
    expect(db.all<Row>("SELECT * FROM order_items WHERE id = 'i-gone'")[0]).toMatchObject({ deleted: 1, name: '' });
    const text = dump(db);
    for (const secret of ['gizli-model', 'Gizli Oda', 'gizli-pencere-notu', 'gizli-parca-notu', 'gizli-katman-notu', 'Gizli Aksesuar']) {
      expect(text).not.toContain(secret);
    }
    // Canlı satırlar (yeni sütun hariç) aynen.
    const liveAfter = liveTables.map((table) => stripSync(withPrices<Row>(db, table, 'WHERE deleted = 0 ORDER BY id')));
    expect(liveAfter.map((rows) => rows.map(({ variant_id: _variant, discount_divisor: _divisor, deposit_method: _depositMethod, method: _method, supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest))).toEqual(
      liveBefore.map((rows) => rows.map(({ variant_id: _variant, discount_divisor: _divisor, deposit_method: _depositMethod, method: _method, supply_status: _supply, supply_ordered_at: _orderedAt, order_id: _orderId, ...rest }) => rest)),
    );
    expect(text).toContain('canli-model');
    expect(text).toContain('canli-katman-notu');
    expect(text).toContain('Canlı Aksesuar');
  });

  it('loadAll migrate sonrası eskisiyle aynı ağacı kurar; yeni alanlar boş', () => {
    const db = v18Db();
    migrate(db);
    const state = loadAll(db);
    expect(state.productVariants).toEqual([]);
    expect(state.settings).toMatchObject({ fabricAllowanceCm: 20, shopName: 'Perde Evi', minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null });
    const layers = state.orders[0].rooms[0].windows[0].productLayers;
    expect(layers.map((layer) => layer.id)).toEqual(['l-tul', 'l-jaluzi']);
    expect(layers[0].pricing).toMatchObject({ variantId: null, fabricId: 'f1', quantity: 9.71, unitPrice: 670 });
    expect(layers[1].addons.map((addon) => [addon.id, addon.source])).toEqual([
      ['ad-drive', 'drive'],
      ['ad-manual', 'manual'],
    ]);
    // Boş kalan alanlar null: sıfıra düşmedi.
    expect(createTul().pricing.variantId).toBeNull();
  });

  it('v18 yedeği açılır: sürüm 19a çıkar, silinmiş metin temiz, canlı veri yerinde', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v19-'));
    try {
      const file = path.join(dir, 'v18.db');
      v18Db(file).close();
      const candidate = openNodeDb(file);
      try {
        expect(inspectBackup(candidate)).toMatchObject({ ok: true, customerCount: 1, orderCount: 1 });
        expect(readUserVersion(candidate)).toBe(31);
        const text = dump(candidate);
        expect(text).not.toContain('gizli-model');
        expect(text).toContain('canli-model');
        expect(candidate.all('PRAGMA foreign_key_check')).toEqual([]);
      } finally {
        candidate.close();
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('miktar kuralları kalıcılık gidiş-dönüş: kaydet, yükle, yedekle, geri yükle', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v19-rules-'));
    try {
      const db = openNodeDb(path.join(dir, 'live.db'));
      migrate(db);
      const settings = { ...defaultShopSettings(), fabricAllowanceCm: 20, minPliseM2: 1, minMechanicalM2: 0.8, quantityRoundStep: 0.1 };
      const persister = createPersister(db);
      const state = { customers: [], orders: [], brands: [], fabrics: [], pleatTypes: [], productVariants: [], contractClauses: [], settings };
      expect(persister.flush(state).status).toBe('written');
      expect(loadAll(db).settings).toEqual(settings);

      // Kural kaldırılınca NULL yazılır, sıfır değil.
      expect(persister.flush({ ...state, settings: { ...settings, minPliseM2: null } }).status).toBe('written');
      expect(db.all<Row>("SELECT * FROM shop_settings WHERE id = 'shop'")[0]).toMatchObject({ min_plise_m2: null, min_mechanical_m2: 0.8, quantity_round_step: 0.1 });
      expect(persister.flush(state).status).toBe('written');

      const target = path.join(dir, 'yedek.db');
      writeBackupFile(db, target, NOW);
      const other = openNodeDb(path.join(dir, 'other.db'));
      migrate(other);
      const candidate = openNodeDb(target);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true });
      candidate.close();
      restoreFromFile(other, target, NOW);
      expect(loadAll(other).settings).toEqual(settings);
      other.close();
      db.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
