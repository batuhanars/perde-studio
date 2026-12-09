import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { withPrices } from './testing/priceViews';
import { stripSync } from './testing/stripSync';
import { SEED_ORDER } from './testing/syncFixture';

// Senkron K4b-1: migration v26 (16 yerel tabloya senkron sütunları).

const NOW = '2026-11-30T10:00:00.000Z';

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** v25 şemasında küçük tablet durumu. */
function fillV25(db: Db): void {
  for (let index = 0; index < 25; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 25');
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', { id: 'o1', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW, deposit: 12000, deposit_method: 'cash', updated_at: NOW });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'order_payments', { id: 'p1', order_id: 'o1', paid_on: '2026-11-14', amount: 20000, method: 'card', updated_at: NOW });
  insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 20, shop_name: 'Perde Evi', updated_at: NOW });
}

describe('migration v26 (Senkron K4b-1)', () => {
  it('v25 veritabanı korunur; senkron sütunları varsayılanla (bekleyen yok)', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(27);
    const db = openNodeDb();
    fillV25(db);
    const before = ['customers', 'orders', 'rooms', 'order_payments', 'shop_settings'].map((t) => db.all<Row>(`SELECT * FROM ${t}`));

    migrate(db);

    expect(readUserVersion(db)).toBe(27);
    const after = ['customers', 'orders', 'rooms', 'order_payments', 'shop_settings'].map((t) => stripSync(withPrices<Row>(db, t)));
    expect(after).toEqual(before);
    for (const table of ['customers', 'orders', 'rooms', 'order_payments', 'shop_settings']) {
      for (const row of db.all<Row>(`SELECT sync_pending, sync_rev, sync_changed_at FROM ${table}`)) {
        expect(row).toEqual({ sync_pending: 0, sync_rev: 0, sync_changed_at: null });
      }
    }
    expect(loadAll(db).orders[0]).toMatchObject({ id: 'o1', deposit: 12000, depositMethod: 'cash' });
  });

  it('22 yerel tablonun (16 ana + 6 fiyat, v27) hepsinde üç sütun var; sync_pending 0/1 dışını reddeder', () => {
    const db = openNodeDb();
    migrate(db);
    expect(SEED_ORDER).toHaveLength(22);
    for (const table of SEED_ORDER) {
      const names = db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name);
      expect(names).toEqual(expect.arrayContaining(['sync_pending', 'sync_rev', 'sync_changed_at']));
    }
    insert(db, 'customers', { id: 'c1', name: 'A', created_at: NOW, updated_at: NOW });
    expect(() => db.run("UPDATE customers SET sync_pending = 2 WHERE id = 'c1'", [])).toThrow();
  });

  it('boş veritabanı doğrudan v26 kurulur ve ikinci migrate no-op', () => {
    const db = openNodeDb();
    migrate(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(27);
  });
});
