import { inspectBackup } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-11-03T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

function fabricRow(id: string, unit: string, extra: Record<string, SqlValue> = {}): Record<string, SqlValue> {
  return { id, brand: id, model: 'M', unit, created_at: NOW, updated_at: NOW, ...extra };
}

/** v13 şemasında küçük tablet: her gruba düşecek kayıtlar, katmanlarla bağlı. */
function v13Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 13; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 13');

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 0, canvas_y: 0, updated_at: NOW });

  insert(db, 'fabrics', fabricRow('mt-plain', 'mt')); // kullanılmamış mt: varsayılan kumaş
  insert(db, 'fabrics', fabricRow('adet-plain', 'adet')); // birim tahmini: aksesuar
  insert(db, 'fabrics', fabricRow('m2-plain', 'm2')); // birim tahmini: mekanik
  insert(db, 'fabrics', fabricRow('rustik-mt', 'mt')); // rustikte kullanılmış: aksesuar
  insert(db, 'fabrics', fabricRow('stor-m2', 'm2')); // storda kullanılmış: mekanik
  insert(db, 'fabrics', fabricRow('both', 'mt')); // rustik + tül: kumaş kazanır
  insert(db, 'fabrics', fabricRow('adet-in-tul', 'adet')); // birimden aksesuar, tülde kullanılmış: kumaş kazanır
  insert(db, 'fabrics', fabricRow('archived-m2', 'm2', { archived_at: NOW })); // arşivli de aynı işlem

  const layer = (id: string, index: number, type: string, fabricId: string) =>
    insert(db, 'product_layers', { id, window_id: 'w1', sort_index: index, type, fabric_id: fabricId, updated_at: NOW });
  layer('l1', 0, 'rustik', 'rustik-mt');
  layer('l2', 1, 'stor', 'stor-m2');
  layer('l3', 2, 'rustik', 'both');
  layer('l4', 3, 'tul', 'both');
  layer('l5', 4, 'tul', 'adet-in-tul');
  return db;
}

function categories(db: Db): Record<string, string> {
  const rows = db.all<{ id: string; category: string }>('SELECT id, category FROM fabrics');
  return Object.fromEntries(rows.map((row) => [row.id, row.category]));
}

describe('migration v14: fabrics.category (Teslim K1)', () => {
  it('v13 -> v14: son sürüme çıkar; birim tahmini, sonra kullanım, iki yerde kullanılanda kumaş kazanır, arşivli de', () => {
    const db = v13Db();
    migrate(db);

    expect(readUserVersion(db)).toBe(28);
    expect(CURRENT_SCHEMA_VERSION).toBe(28);
    expect(categories(db)).toEqual({
      'mt-plain': 'fabric',
      'adet-plain': 'accessory',
      'm2-plain': 'mechanical',
      'rustik-mt': 'accessory',
      'stor-m2': 'mechanical',
      both: 'fabric',
      'adet-in-tul': 'fabric',
      'archived-m2': 'mechanical',
    });
  });

  it('loadAll kategoriyi okur', () => {
    const db = v13Db();
    migrate(db);
    const loaded = loadAll(db).fabrics;
    expect(loaded.find((fabric) => fabric.id === 'adet-plain')?.category).toBe('accessory');
    expect(loaded.find((fabric) => fabric.id === 'archived-m2')?.category).toBe('mechanical');
  });

  it('boş tablo: sorunsuz çıkar', () => {
    const db = openNodeDb();
    for (let index = 0; index < 13; index += 1) db.exec(MIGRATIONS[index]);
    db.exec('PRAGMA user_version = 13');
    migrate(db);
    expect(readUserVersion(db)).toBe(28);
    expect(loadAll(db).fabrics).toEqual([]);
  });

  it('ikinci migrate no-op; v13 yedeği geri yükleme yolunda v14e çıkar', () => {
    const db = v13Db();
    insert(db, 'app_meta', { key: 'snapshot_at', value: NOW });
    expect(inspectBackup(db)).toMatchObject({ ok: true });
    expect(readUserVersion(db)).toBe(28);
    expect(categories(db)['rustik-mt']).toBe('accessory');
    migrate(db);
    expect(categories(db)['both']).toBe('fabric');
  });

  it('CHECK: category yalnız beş değerden biri', () => {
    const db = v13Db();
    migrate(db);
    expect(() => db.run("UPDATE fabrics SET category = 'x' WHERE id = 'mt-plain'", [])).toThrow();
    expect(() => db.run("UPDATE fabrics SET category = 'wallpaper' WHERE id = 'mt-plain'", [])).not.toThrow();
  });
});
