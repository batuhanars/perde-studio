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

/** İlk `version` migration uygulanmış veritabanı; sipariş ve (v7'den itibaren) sözleşme maddesi dolu. */
function seededDb(version: 1 | 2 | 3 | 4 | 5 | 6 | 7): Db {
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
  if (version >= 7) insert(db, 'contract_clauses', { id: 'k1', sort_index: 0, text: 'Madde', updated_at: NOW });
  return db;
}

describe.each([1, 2, 3, 4, 5, 6, 7] as const)('migration v8: v%i -> v8', (from) => {
  it('güncel sürüme çıkar; mevcut veri yerinde; order_contracts boş', () => {
    const db = seededDb(from);
    migrate(db);

    expect(readUserVersion(db)).toBe(27);
    expect(db.all('SELECT id FROM order_contracts')).toEqual([]);
    expect(db.all<Record<string, SqlValue>>('SELECT * FROM orders')[0].locked_at).toBe(from >= 5 ? NOW : null);
    expect(db.all('SELECT id FROM rooms')).toHaveLength(1);
    expect(db.all('SELECT id FROM contract_clauses')).toHaveLength(from >= 7 ? 1 : 0);
  });

  it('sözleşme satırı yazılabilir; olmayan siparişe FK reddeder; ikinci migrate no-op', () => {
    const db = seededDb(from);
    migrate(db);
    insert(db, 'order_contracts', { id: 'o1', order_id: 'o1', snapshot: '{}', updated_at: NOW });
    expect(() => insert(db, 'order_contracts', { id: 'x', order_id: 'yok', snapshot: '{}', updated_at: NOW })).toThrow();
    migrate(db);
    expect(readUserVersion(db)).toBe(27);
    expect(db.all('SELECT id FROM order_contracts')).toHaveLength(1);
  });
});
