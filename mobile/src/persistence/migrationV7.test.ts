import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-15T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** İlk `version` migration uygulanmış veritabanı; sipariş, ölçü, kilit ve firma bilgisi (olduğu sürümde) dolu. */
function seededDb(version: 1 | 2 | 3 | 4 | 5 | 6): Db {
  const db = openNodeDb();
  for (let index = 0; index < version; index += 1) db.exec(MIGRATIONS[index]);
  db.exec(`PRAGMA user_version = ${version}`);

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  const order: Record<string, SqlValue> = {
    id: 'o1',
    customer_id: 'c1',
    number: 1,
    status: 'measuring',
    order_date: NOW,
    updated_at: NOW,
  };
  if (version >= 5) order.locked_at = NOW;
  insert(db, 'orders', order);
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 1, canvas_y: 2, updated_at: NOW });
  insert(db, 'width_segments', { id: 's1', window_id: 'w1', sort_index: 0, kind: 'wall', width: 180, updated_at: NOW });
  insert(db, 'product_layers', { id: 'pt', window_id: 'w1', sort_index: 0, type: 'tul', updated_at: NOW });
  if (version >= 6) {
    insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 20, shop_name: 'Yıldırım Perde', updated_at: NOW });
  }
  return db;
}

describe.each([1, 2, 3, 4, 5, 6] as const)('migration v7: v%i -> v7', (from) => {
  it('güncel sürüme çıkar; mevcut veri yerinde; contract_clauses boş', () => {
    const db = seededDb(from);
    migrate(db);

    expect(readUserVersion(db)).toBe(32);
    expect(db.all('SELECT id FROM contract_clauses')).toEqual([]);

    const order = db.all<Record<string, SqlValue>>('SELECT * FROM orders')[0];
    expect(order.id).toBe('o1');
    // Eksik işin eski kilidi v32'de açılır (MT §8).
    expect(order.locked_at).toBeNull();
    expect(db.all<Record<string, SqlValue>>('SELECT * FROM width_segments')[0].width).toBe(180);
    expect(db.all('SELECT id FROM product_layers')).toHaveLength(1);

    const settings = db.all<Record<string, SqlValue>>('SELECT * FROM shop_settings');
    expect(settings).toHaveLength(from >= 6 ? 1 : 0);
    if (from >= 6) expect(settings[0].shop_name).toBe('Yıldırım Perde');
  });

  it('yeni tablo yazılabilir ve ikinci migrate no-op', () => {
    const db = seededDb(from);
    migrate(db);
    insert(db, 'contract_clauses', { id: 'k1', sort_index: 0, text: 'Madde', updated_at: NOW });
    migrate(db);
    expect(readUserVersion(db)).toBe(32);
    expect(db.all('SELECT id FROM contract_clauses')).toHaveLength(1);
    expect(db.all('SELECT id FROM orders')).toHaveLength(1);
  });
});
