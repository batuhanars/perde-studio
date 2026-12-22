import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

// Teslim Revize AG: migration v20 (iskonto böleni, tür birimi, fiyatsız Kurdele kalemi temizliği).

const NOW = '2026-11-05T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

function addon(id: string, name: string, source: string, unitPrice: number | null, sortIndex: number): Row {
  return { id, layer_id: 'l-jaluzi', sort_index: sortIndex, name, unit: 'adet', quantity: 1, unit_price: unitPrice, source, updated_at: NOW };
}

/** Tabletteki durumun küçük hali, v19 şemasında. */
function v19Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 19; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 19');
  db.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, discount_percent: 10, updated_at: NOW });
  insert(db, 'orders', { id: 'o2', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW, discount: 250, updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l-jaluzi', window_id: 'w1', sort_index: 0, type: 'jaluzi', width: 100, height: 120, updated_at: NOW });
  insert(db, 'product_variants', { id: 'v1', product_type: 'jaluzi', sort_index: 0, name: 'Ahşap 25 mm', unit_price: 950, updated_at: NOW });
  insert(db, 'layer_addons', addon('ad-ribbon-free', 'Kurdele', 'option', null, 0));
  insert(db, 'layer_addons', addon('ad-ribbon-priced', 'Kurdele', 'option', 40, 1));
  insert(db, 'layer_addons', addon('ad-border', 'Bordür', 'option', null, 2));
  insert(db, 'layer_addons', addon('ad-ribbon-manual', 'Kurdele', 'manual', null, 3));
  return db;
}

describe('migration v20 (Teslim Revize AG)', () => {
  it('sürüm 20; bölen NULL, mevcut tür m2, yüzde ve tutar aynen', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(28);
    const db = v19Db();
    migrate(db);
    expect(readUserVersion(db)).toBe(28);
    expect(db.all<Row>('SELECT id, discount, discount_percent, discount_divisor FROM order_prices ORDER BY id')).toEqual([
      { id: 'o1', discount: null, discount_percent: 10, discount_divisor: null },
      { id: 'o2', discount: 250, discount_percent: null, discount_divisor: null },
    ]);
    expect(db.all<Row>('SELECT v.id, v.unit, vp.unit_price FROM product_variants v LEFT JOIN variant_prices vp ON vp.id = v.id')).toEqual([{ id: 'v1', unit: 'm2', unit_price: null }]);
    const state = loadAll(db);
    expect(state.orders.map((order) => order.discountDivisor)).toEqual([null, null]);
    expect(state.productVariants[0]).toMatchObject({ unit: 'm2', unitPrice: null, optionKey: null }) // v23: jaluzi tür fiyatı boşaltılır;
  });

  it('fiyatsız option Kurdele silinmiş sayılır; fiyatlı, başka option ve manual kalem durur', () => {
    const db = v19Db();
    migrate(db);
    const deleted = new Map(db.all<{ id: string; deleted: number }>('SELECT id, deleted FROM layer_addons').map((row) => [row.id, row.deleted]));
    expect(deleted.get('ad-ribbon-free')).toBe(1);
    expect(deleted.get('ad-ribbon-priced')).toBe(0);
    expect(deleted.get('ad-border')).toBe(0);
    expect(deleted.get('ad-ribbon-manual')).toBe(0);
    expect(loadAll(db).orders[0].rooms[0].windows[0].productLayers[0].addons.map((a) => a.id)).toEqual(['ad-ribbon-priced', 'ad-border', 'ad-ribbon-manual']);
  });

  it('ikinci migrate no-op', () => {
    const db = v19Db();
    migrate(db);
    const first = JSON.stringify(db.all('SELECT * FROM layer_addons ORDER BY id'));
    migrate(db);
    expect(readUserVersion(db)).toBe(28);
    expect(JSON.stringify(db.all('SELECT * FROM layer_addons ORDER BY id'))).toBe(first);
  });

  it('CHECK: bölen > 1, tür birimi mt / m2 / adet', () => {
    const db = v19Db();
    migrate(db);
    expect(() => db.run("UPDATE order_prices SET discount_divisor = 1.2 WHERE id = 'o1'", [])).not.toThrow();
    expect(() => db.run("UPDATE order_prices SET discount_divisor = 1 WHERE id = 'o1'", [])).toThrow();
    expect(() => db.run("UPDATE order_prices SET discount_divisor = 0.5 WHERE id = 'o1'", [])).toThrow();
    for (const unit of ['mt', 'm2', 'adet']) expect(() => db.run('UPDATE product_variants SET unit = ?', [unit])).not.toThrow();
    expect(() => db.run("UPDATE product_variants SET unit = 'kg'", [])).toThrow();
  });
});
