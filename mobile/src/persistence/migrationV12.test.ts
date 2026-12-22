import { inspectBackup } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';

const NOW = '2026-10-22T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

type Row = Record<string, SqlValue>;

function layers(db: Db): Row[] {
  return withPrices<Row>(db, 'product_layers', 'ORDER BY window_id, sort_index, id');
}

/**
 * Tabletteki durumun küçük hali, v11 şemasında:
 * - wa (açık sipariş): fon + tül + rustik (otomatik miktar, uzunluk boş) + elle miktarlı rustik
 * - wb (kilitli sipariş): rustik, otomatik miktar 3,64 (uzunluk boş)
 */
function v11Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 11; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 11');

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-open', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o-lock', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW, locked_at: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r-open', order_id: 'o-open', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'rooms', { id: 'r-lock', order_id: 'o-lock', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'wa', room_id: 'r-open', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'windows', { id: 'wb', room_id: 'r-lock', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });
  insert(db, 'fabrics', { id: 'f1', brand: 'Karaca', model: 'Valens', unit: 'mt', unit_price: 2850, created_at: NOW, updated_at: NOW });

  const base = { updated_at: NOW };
  insert(db, 'product_layers', { ...base, id: 'a-fon', window_id: 'wa', sort_index: 0, type: 'fon', side: 'left', width: 90, height: 250 });
  insert(db, 'product_layers', { ...base, id: 'a-tul', window_id: 'wa', sort_index: 1, type: 'tul', width: 364, fabric_id: 'f1', quantity: 9.71, unit_price: 670 });
  insert(db, 'product_layers', { ...base, id: 'a-rustik-auto', window_id: 'wa', sort_index: 2, type: 'rustik', fabric_id: 'f1', quantity: 3.64, quantity_manual: 0, unit_price: 450 });
  insert(db, 'product_layers', { ...base, id: 'a-rustik-manual', window_id: 'wa', sort_index: 3, type: 'rustik', fabric_id: 'f1', quantity: 7.28, quantity_manual: 1, unit_price: 450 });
  insert(db, 'product_layers', { ...base, id: 'b-rustik', window_id: 'wb', sort_index: 0, type: 'rustik', quantity: 3.64, quantity_manual: 0, unit_price: 450 });
  return db;
}

describe('migration v12: rustik ataması tablosu ve quantity_unit (Teslim Revize H)', () => {
  it('v11 -> v12: sürüm 12; rustikler mt, diğer satırlar NULL ve aynı; atama tablosu boş', () => {
    const db = v11Db();
    const before = layers(db);

    migrate(db);

    expect(readUserVersion(db)).toBe(28);
    expect(CURRENT_SCHEMA_VERSION).toBe(28);
    const after = layers(db);
    expect(after).toHaveLength(before.length);
    for (const old of before) {
      const row = after.find((candidate) => candidate.id === old.id)!;
      // Tek istisna H3: kilitsiz siparişte uzunluğu boş otomatik rustiğin miktarı NULL olur (aşağıdaki test).
      for (const column of Object.keys(old)) {
        if (old.id === 'a-rustik-auto' && column === 'quantity') continue;
        expect(row[column]).toStrictEqual(old[column]);
      }
      expect(row.quantity_unit).toBe(old.type === 'rustik' ? 'mt' : null);
    }
    expect(db.all('SELECT * FROM rustik_attachments')).toEqual([]);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('H3: uzunluğu boş otomatik rustiğin miktarı NULL olur; elle miktar, fiyat ve KİLİTLİ siparişin saklı miktarı olduğu gibi kalır', () => {
    const db = v11Db();
    migrate(db);
    const byId = (id: string) => layers(db).find((row) => row.id === id)!;

    expect(byId('a-rustik-auto')).toMatchObject({ quantity: null, quantity_manual: 0, unit_price: 450, fabric_id: 'f1', width: null });
    expect(byId('a-rustik-manual')).toMatchObject({ quantity: 7.28, quantity_manual: 1, unit_price: 450 });
    expect(byId('b-rustik')).toMatchObject({ quantity: 3.64, quantity_manual: 0, unit_price: 450 }); // kilitli
    // Uzunluk türetilmiş değerle doldurulmaz (kural 1): width hâlâ NULL.
    expect(layers(db).filter((row) => row.type === 'rustik').every((row) => row.width === null)).toBe(true);
    // Tül/fon miktarlarına dokunulmaz.
    expect(byId('a-tul')).toMatchObject({ quantity: 9.71, unit_price: 670 });
  });

  it('mevcut rustiklerin ataması boş yüklenir (tahmin edilmez)', () => {
    const db = v11Db();
    migrate(db);
    const windowA = loadAll(db).orders.find((order) => order.id === 'o-open')!.rooms[0].windows[0];
    const rustiks = windowA.productLayers.filter((layer) => layer.type === 'rustik');
    expect(rustiks).toHaveLength(2);
    for (const rustik of rustiks) expect(rustik).toMatchObject({ attachedLayerIds: [] });
  });

  it('CHECK: quantity_unit mt, m2 (v17) ya da adet; atama bir katmana ve rustiğe bağlı, bir perde tek satır', () => {
    const db = v11Db();
    migrate(db);

    expect(() => db.run("UPDATE product_layers SET quantity_unit = 'kg' WHERE id = 'a-rustik-auto'", [])).toThrow();
    expect(() => db.run("UPDATE product_layers SET quantity_unit = 'm2' WHERE id = 'a-rustik-auto'", [])).not.toThrow(); // v17
    expect(() => db.run("UPDATE product_layers SET quantity_unit = 'adet' WHERE id = 'a-rustik-auto'", [])).not.toThrow();

    insert(db, 'rustik_attachments', { id: 'a-fon', rustik_layer_id: 'a-rustik-auto', order_id: 'o-open', updated_at: NOW });
    expect(() => insert(db, 'rustik_attachments', { id: 'a-fon', rustik_layer_id: 'a-rustik-manual', order_id: 'o-open', updated_at: NOW })).toThrow(); // bir perde tek rustikte
    expect(() => insert(db, 'rustik_attachments', { id: 'yok', rustik_layer_id: 'a-rustik-auto', order_id: 'o-open', updated_at: NOW })).toThrow(); // FK
    expect(() => insert(db, 'rustik_attachments', { id: 'a-tul', rustik_layer_id: 'yok', order_id: 'o-open', updated_at: NOW })).toThrow(); // FK
  });

  it('ikinci migrate no-op; v11 yedeği geri yükleme yolunda (inspectBackup) v12\'ye çıkar', () => {
    const db = v11Db();
    insert(db, 'app_meta', { key: 'snapshot_at', value: NOW });
    expect(inspectBackup(db)).toMatchObject({ ok: true, orderCount: 2 });
    expect(readUserVersion(db)).toBe(28);
    migrate(db);
    expect(layers(db).filter((row) => row.quantity_unit === 'mt')).toHaveLength(3);
  });
});
