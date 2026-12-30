import { applyRowOps } from './applyRowOps';
import type { Db, SqlValue } from '@shared/persistence/db';
import type { RowOp } from './diff';
import { loadAll } from './loadAll';
import { completeLegacyLocks } from './legacyLocks';
import { CURRENT_SCHEMA_VERSION, migrate, readUserVersion } from './migrations';
import { TABLE_COLUMNS, TABLES_PARENT_FIRST, type TableName } from '@shared/persistence/rows';
import { openNodeDb } from './testing/nodeDb';
import { copyAsV26, initV26, PRICE_TABLES } from './testing/toV26';
import { FIXTURE, IDS, NOW, seedFixture } from './testing/syncFixture';

// Senkron K4b2-1: migration v27 (6 fiyat tablosu, order_id sütunları, veri taşıma). Fixture: `syncFixture` (uydurma veri)
// + ikinci (kilitli) siparişte oda/pencere/katman/ek kalem/kalem + silinmiş satırlar.

type Row = Record<string, SqlValue>;

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const X = {
  room2: id(101),
  window2: id(102),
  seg2: id(103),
  layer2: id(104),
  addon2: id(105),
  item2: id(106),
  windowGone: id(107),
  layerGone: id(108),
  addonGone: id(109),
  itemGone: id(110),
  attachGone: id(111),
};

/** v27 yapısında fixture + ek satırlar; bütün yazım gerçek kapıdan (`applyRowOps`) geçer. */
function seedV27(): Db {
  const db = openNodeDb();
  migrate(db);
  seedFixture(db);

  const upserts: RowOp[] = [
    // ikinci sipariş kilitli ve kendi ağacı var
    { kind: 'upsert', table: 'orders', row: { ...FIXTURE.orders[1], locked_at: '2026-11-29T12:00:00.000Z' } },
    { kind: 'upsert', table: 'order_prices', row: { ...FIXTURE.order_prices[1], deposit: 1000, deposit_method: 'transfer' } },
    { kind: 'upsert', table: 'rooms', row: { id: X.room2, order_id: IDS.order2, sort_index: 0, name: 'Yatak' } },
    { kind: 'upsert', table: 'windows', row: { ...FIXTURE.windows[0], id: X.window2, room_id: X.room2, order_id: IDS.order2 } },
    { kind: 'upsert', table: 'width_segments', row: { ...FIXTURE.width_segments[0], id: X.seg2, window_id: X.window2, order_id: IDS.order2 } },
    { kind: 'upsert', table: 'product_layers', row: { ...FIXTURE.product_layers[0], id: X.layer2, window_id: X.window2, order_id: IDS.order2 } },
    { kind: 'upsert', table: 'layer_prices', row: { id: X.layer2, order_id: IDS.order2, unit_price: 12 } },
    { kind: 'upsert', table: 'layer_addons', row: { ...FIXTURE.layer_addons[0], id: X.addon2, layer_id: X.layer2, order_id: IDS.order2 } },
    { kind: 'upsert', table: 'addon_prices', row: { id: X.addon2, order_id: IDS.order2, unit_price: null } },
    { kind: 'upsert', table: 'order_items', row: { ...FIXTURE.order_items[0], id: X.item2, order_id: IDS.order2, name: 'Halka', quantity: null } },
    { kind: 'upsert', table: 'order_item_prices', row: { id: X.item2, order_id: IDS.order2, unit_price: null } },
    // ilk siparişte sonradan silinecek satırlar
    { kind: 'upsert', table: 'windows', row: { ...FIXTURE.windows[0], id: X.windowGone, order_id: IDS.order } },
    { kind: 'upsert', table: 'product_layers', row: { ...FIXTURE.product_layers[1], id: X.layerGone, window_id: X.windowGone, order_id: IDS.order } },
    { kind: 'upsert', table: 'layer_prices', row: { id: X.layerGone, order_id: IDS.order, unit_price: 77 } },
    { kind: 'upsert', table: 'layer_addons', row: { ...FIXTURE.layer_addons[0], id: X.addonGone, layer_id: X.layerGone, order_id: IDS.order } },
    { kind: 'upsert', table: 'addon_prices', row: { id: X.addonGone, order_id: IDS.order, unit_price: 9 } },
    { kind: 'upsert', table: 'rustik_attachments', row: { id: X.layerGone, rustik_layer_id: IDS.layerRustik, order_id: IDS.order } },
    { kind: 'upsert', table: 'order_items', row: { ...FIXTURE.order_items[0], id: X.itemGone, sort_index: 1, name: 'Silinecek' } },
    { kind: 'upsert', table: 'order_item_prices', row: { id: X.itemGone, order_id: IDS.order, unit_price: 31.5 } },
  ];
  applyRowOps(db, upserts, NOW);
  const tombstones: RowOp[] = [
    { kind: 'tombstone', table: 'rustik_attachments', id: X.layerGone },
    { kind: 'tombstone', table: 'addon_prices', id: X.addonGone },
    { kind: 'tombstone', table: 'layer_addons', id: X.addonGone },
    { kind: 'tombstone', table: 'layer_prices', id: X.layerGone },
    { kind: 'tombstone', table: 'product_layers', id: X.layerGone },
    { kind: 'tombstone', table: 'windows', id: X.windowGone },
    { kind: 'tombstone', table: 'order_item_prices', id: X.itemGone },
    { kind: 'tombstone', table: 'order_items', id: X.itemGone },
  ];
  applyRowOps(db, tombstones, '2026-11-30T11:00:00.000Z');
  // v27 öncesi biçim: marka tablosu (v28) bu testin konusu değil; migrationV28.test.ts kapsar.
  db.run('UPDATE fabrics SET brand_id = NULL', []);
  db.run('DELETE FROM brands', []);
  return db;
}

/** v27 veritabanının v26 biçimli kopyası (migration girdisi). */
function v26From(source: Db): Db {
  const db = openNodeDb();
  initV26(db);
  copyAsV26(source, db);
  return db;
}

const countOf = (db: Db, table: string): number => db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)[0].n;

function dumpOf(db: Db, table: TableName): Row[] {
  const columns = [...(TABLE_COLUMNS[table] as readonly string[]), 'deleted', 'updated_at'].join(', ');
  return db.all<Row>(`SELECT ${columns} FROM ${table} ORDER BY id`);
}

describe('migration v27 (Senkron K4b2): fiyat tabloları ve order_id', () => {
  it('v26 gerçekçi veri -> v27: satır sayıları tablo tablo eşit, her değer aynı, order_id doğru', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    const expected = seedV27();
    const db = v26From(expected);
    completeLegacyLocks(expected); // v32 eski kilit kuralı iki tarafta da
    expect(readUserVersion(db)).toBe(26);
    const mainCountsBefore = Object.fromEntries(
      TABLES_PARENT_FIRST.filter((table) => !(table in PRICE_TABLES) && table !== 'brands').map((table) => [table, countOf(db, table)]),
    );

    migrate(db);

    expect(readUserVersion(db)).toBe(34);
    expect(TABLES_PARENT_FIRST).toHaveLength(23);
    for (const table of TABLES_PARENT_FIRST) {
      expect(countOf(db, table)).toBe(countOf(expected, table));
      // fiyat dahil her sütun, order_id dahil, silinmişler dahil, boş değerler boş
      expect(dumpOf(db, table)).toStrictEqual(dumpOf(expected, table));
    }
    // ana tabloların satır sayısı değişmedi; her ana satırın tam bir fiyat satırı var
    for (const [price, main] of Object.entries(PRICE_TABLES)) {
      expect(countOf(db, main)).toBe(mainCountsBefore[main]);
      expect(countOf(db, price)).toBe(mainCountsBefore[main]);
      expect(db.all(`SELECT m.id FROM ${main} m LEFT JOIN ${price} p ON p.id = m.id WHERE p.id IS NULL`)).toEqual([]);
    }
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(db.all<{ foreign_keys: number }>('PRAGMA foreign_keys')[0].foreign_keys).toBe(1);
  });

  it('fiyat değerleri tek tek: dolu aynen, boş NULL (0 değil)', () => {
    const db = v26From(seedV27());
    migrate(db);
    const price = (table: string, rowId: string): Row => db.all<Row>(`SELECT * FROM ${table} WHERE id = ?`, [rowId])[0];

    expect(price('layer_prices', IDS.layerTul).unit_price).toBe(99.99);
    expect(price('layer_prices', IDS.layerFon).unit_price).toBeNull();
    expect(price('layer_prices', IDS.layerRustik).unit_price).toBe(40);
    expect(price('addon_prices', IDS.addon).unit_price).toBe(5.5);
    expect(price('addon_prices', X.addon2).unit_price).toBeNull();
    expect(price('order_item_prices', IDS.item).unit_price).toBe(15.25);
    expect(price('order_item_prices', X.item2).unit_price).toBeNull();
    expect(price('fabric_prices', IDS.fabric)).toMatchObject({ unit_price: 120.5, price_updated_at: '2026-11-20T08:00:00.000Z' });
    expect(price('variant_prices', IDS.variant).unit_price).toBe(80);
    expect(price('order_prices', IDS.order)).toMatchObject({
      order_id: IDS.order,
      discount: 100,
      discount_percent: null,
      discount_divisor: 2,
      discount_includes_items: 1,
      deposit: 500.5,
      deposit_method: 'cash',
    });
    expect(price('order_prices', IDS.order2)).toMatchObject({ discount: null, discount_percent: 10, discount_divisor: null, deposit: 1000, deposit_method: 'transfer' });
  });

  it('order_id zincirden: ikinci (kilitli) sipariş karışmaz; silinmiş satırlar da çözülür', () => {
    const db = v26From(seedV27());
    migrate(db);
    const orderOf = (table: string, rowId: string): string => db.all<{ order_id: string }>(`SELECT order_id FROM ${table} WHERE id = ?`, [rowId])[0].order_id;

    expect(orderOf('windows', IDS.window)).toBe(IDS.order);
    expect(orderOf('windows', X.window2)).toBe(IDS.order2);
    expect(orderOf('width_segments', X.seg2)).toBe(IDS.order2);
    expect(orderOf('product_layers', X.layer2)).toBe(IDS.order2);
    expect(orderOf('layer_addons', X.addon2)).toBe(IDS.order2);
    expect(orderOf('layer_prices', X.layer2)).toBe(IDS.order2);
    expect(orderOf('addon_prices', X.addon2)).toBe(IDS.order2);
    expect(orderOf('order_item_prices', X.item2)).toBe(IDS.order2);
    expect(orderOf('rustik_attachments', IDS.layerTul)).toBe(IDS.order);
    // silinmişler
    expect(orderOf('windows', X.windowGone)).toBe(IDS.order);
    expect(orderOf('product_layers', X.layerGone)).toBe(IDS.order);
    expect(orderOf('layer_addons', X.addonGone)).toBe(IDS.order);
    expect(orderOf('rustik_attachments', X.layerGone)).toBe(IDS.order);
    expect(orderOf('layer_prices', X.layerGone)).toBe(IDS.order);
  });

  it('silinmiş ana satırın fiyat satırı da silinmiş (ve tersi: canlı satırın fiyatı canlı)', () => {
    const db = v26From(seedV27());
    migrate(db);
    for (const [price, main] of Object.entries(PRICE_TABLES)) {
      expect(db.all(`SELECT m.id FROM ${main} m JOIN ${price} p ON p.id = m.id WHERE m.deleted <> p.deleted`)).toEqual([]);
    }
    for (const price of ['layer_prices', 'addon_prices', 'order_item_prices']) {
      expect(db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${price} WHERE deleted = 1`)[0].n).toBe(1);
    }
    // silinmiş katmanın fiyatı tombstone'da bile yerinde (silme fiyatı temizlemez)
    expect(db.all<Row>('SELECT deleted, unit_price FROM layer_prices WHERE id = ?', [X.layerGone])).toEqual([{ deleted: 1, unit_price: 77 }]);
  });

  it('senkron işaretleri ana satırdan kopyalanır (bekleyen ana satırın fiyatı da bekler)', () => {
    const db = v26From(seedV27());
    migrate(db);
    for (const [price, main] of Object.entries(PRICE_TABLES)) {
      expect(
        db.all(
          `SELECT m.id FROM ${main} m JOIN ${price} p ON p.id = m.id
           WHERE m.sync_pending <> p.sync_pending OR m.sync_rev <> p.sync_rev OR m.updated_at <> p.updated_at
              OR COALESCE(m.sync_changed_at, '') <> COALESCE(p.sync_changed_at, '')`,
        ),
      ).toEqual([]);
    }
    expect(db.all('SELECT id FROM layer_prices WHERE sync_pending = 1').length).toBeGreaterThan(0);
  });

  it('ana tablolardan fiyat sütunları kalktı; order_id sütunları ve indeksler yerinde', () => {
    const db = v26From(seedV27());
    migrate(db);
    const columns = (table: string): string[] => db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name);

    for (const gone of ['discount', 'discount_percent', 'discount_divisor', 'discount_includes_items', 'deposit', 'deposit_method']) {
      expect(columns('orders')).not.toContain(gone);
    }
    for (const table of ['product_layers', 'layer_addons', 'order_items', 'fabrics', 'product_variants']) expect(columns(table)).not.toContain('unit_price');
    expect(columns('fabrics')).not.toContain('price_updated_at');
    expect(columns('fabrics')).toContain('last_used_at');
    for (const table of ['windows', 'width_segments', 'product_layers', 'layer_addons', 'rustik_attachments']) {
      expect(columns(table)).toContain('order_id');
    }
    for (const index of ['idx_windows_order', 'idx_width_segments_order', 'idx_product_layers_order', 'idx_layer_addons_order', 'idx_rustik_attachments_order', 'idx_windows_room', 'idx_width_segments_window', 'idx_product_layers_window', 'idx_layer_addons_layer', 'idx_rustik_attachments_rustik']) {
      expect(db.all(`SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?`, [index])).toHaveLength(1);
    }
    // geçici tablolar kalmaz
    expect(db.all("SELECT name FROM sqlite_temp_master WHERE name LIKE 'keep_%'")).toEqual([]);
    expect(db.all("SELECT name FROM sqlite_master WHERE name LIKE '%_new'")).toEqual([]);
  });

  it('yeni tabloların kısıtları: order_prices.order_id = id, bölen > 1, boş fiyat NULL, ana satırsız fiyat satırı FK ile reddedilir', () => {
    const db = openNodeDb();
    migrate(db);
    seedFixture(db);
    const run = (sql: string, params: SqlValue[] = []) => db.run(sql, params);
    expect(() => run("UPDATE order_prices SET order_id = ? WHERE id = ?", [IDS.order2, IDS.order])).toThrow();
    expect(() => run('UPDATE order_prices SET discount_divisor = 1 WHERE id = ?', [IDS.order])).toThrow();
    expect(() => run('UPDATE order_prices SET discount_divisor = 1.2 WHERE id = ?', [IDS.order])).not.toThrow();
    expect(() => run('UPDATE order_prices SET discount_includes_items = 2 WHERE id = ?', [IDS.order])).toThrow();
    expect(() =>
      run('INSERT INTO layer_prices (id, order_id, updated_at) VALUES (?, ?, ?)', ['yok', IDS.order, NOW]),
    ).toThrow();
    expect(() =>
      run('INSERT INTO fabric_prices (id, updated_at) VALUES (?, ?)', [IDS.fabric, NOW]),
    ).toThrow(); // PRIMARY KEY: ikinci fiyat satırı olmaz
    // fiyat sütunlarının varsayılanı yok: satır NULL ile açılır, 0 ile değil
    run('INSERT INTO fabrics (id, brand, model, unit, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', ['ff', 'M', 'N', 'mt', NOW, NOW]);
    run('INSERT INTO fabric_prices (id, updated_at) VALUES (?, ?)', ['ff', NOW]);
    expect(db.all<Row>("SELECT unit_price, price_updated_at FROM fabric_prices WHERE id = 'ff'")).toEqual([{ unit_price: null, price_updated_at: null }]);
  });

  it('loadAll sonrası domain eşitliği: v27\'de yazılan ile v26 -> v27 taşınan derin eşit (fiyat, iskonto, kapora, katalog fiyatları dahil)', () => {
    const native = seedV27();
    const migrated = v26From(native);
    migrate(migrated);
    completeLegacyLocks(native);

    const expected = loadAll(native);
    const actual = loadAll(migrated);
    expect(actual).toStrictEqual(expected);

    // alanlar gerçekten dolu: karşılaştırma boş şeyleri kıyaslamıyor
    const order = actual.orders.find((candidate) => candidate.id === IDS.order)!;
    expect(order).toMatchObject({ discount: 100, discountDivisor: 2, discountIncludesItems: true, deposit: 500.5, depositMethod: 'cash' });
    expect(order.items[0]).toMatchObject({ unitPrice: 15.25 });
    const layers = order.rooms[0].windows[0].productLayers;
    expect(layers.find((layer) => layer.id === IDS.layerTul)!.pricing.unitPrice).toBe(99.99);
    expect(layers.find((layer) => layer.id === IDS.layerTul)!.addons[0].unitPrice).toBe(5.5);
    expect(layers.find((layer) => layer.id === IDS.layerFon)!.pricing.unitPrice).toBeNull();
    expect(actual.fabrics[0]).toMatchObject({ unitPrice: 120.5, priceUpdatedAt: '2026-11-20T08:00:00.000Z', lastUsedAt: '2026-11-25T08:00:00.000Z' });
    expect(actual.productVariants[0].unitPrice).toBe(80);
    const locked = actual.orders.find((candidate) => candidate.id === IDS.order2)!;
    expect(locked.lockedAt).toBeNull(); // eksik, sözleşmesiz eski kilit açılır (MT §8)
    expect(locked).toMatchObject({ discountPercent: 10, deposit: 1000, depositMethod: 'transfer' });
    // silinmiş satırlar yüklenmez
    expect(order.rooms[0].windows.map((win) => win.id)).toEqual([IDS.window]);
    expect(order.items.map((item) => item.id)).toEqual([IDS.item]);
  });

  it('ikinci migrate no-op; boş veritabanı doğrudan v27 kurulur', () => {
    const db = v26From(seedV27());
    migrate(db);
    const first = TABLES_PARENT_FIRST.map((table) => dumpOf(db, table));
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(TABLES_PARENT_FIRST.map((table) => dumpOf(db, table))).toStrictEqual(first);

    const empty = openNodeDb();
    migrate(empty);
    expect(readUserVersion(empty)).toBe(34);
    for (const table of TABLES_PARENT_FIRST) expect(countOf(empty, table)).toBe(0);
  });

  it('zincir çözülemezse migration hata verir ve geri sarılır (sessiz NULL yok)', () => {
    const source = seedV27();
    const db = v26From(source);
    // Çözülemeyen satır: odası olmayan pencere (FK kapalıyken yazılır; gerçek veride olmaması gerekir)
    db.exec('PRAGMA foreign_keys = OFF');
    db.run(
      "INSERT INTO windows (id, room_id, sort_index, canvas_x, canvas_y, updated_at) VALUES ('yetim', 'yok-oda', 9, 0, 0, ?)",
      [NOW],
    );
    db.exec('PRAGMA foreign_keys = ON');
    const before = TABLES_PARENT_FIRST.filter((table) => !(table in PRICE_TABLES) && table !== 'brands').map((table) => db.all(`SELECT * FROM ${table} ORDER BY id`));

    expect(() => migrate(db)).toThrow(/order_id/);

    expect(readUserVersion(db)).toBe(26);
    expect(db.all("SELECT name FROM sqlite_master WHERE name = 'order_prices'")).toEqual([]);
    expect(
      TABLES_PARENT_FIRST.filter((table) => !(table in PRICE_TABLES) && table !== 'brands').map((table) => db.all(`SELECT * FROM ${table} ORDER BY id`)),
    ).toStrictEqual(before);
    expect(db.all('SELECT name FROM pragma_table_info(\'windows\') WHERE name = \'order_id\'')).toEqual([]);
    expect(db.all("SELECT name FROM sqlite_temp_master WHERE name LIKE 'keep_%'")).toEqual([]);
  });
});
