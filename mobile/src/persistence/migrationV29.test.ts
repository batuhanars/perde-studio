import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { NOW } from './testing/syncFixture';

// Teslim Revize BE: migration v29 (orders.cancelled_at), eski veri değişmez.
describe('migration v29 (Teslim Revize BE): orders.cancelled_at', () => {
  it('v28 -> v29: sipariş yerinde, cancelled_at NULL, yükleme cancelledAt null', () => {
    const db = openNodeDb();
    for (let index = 0; index < 28; index += 1) db.exec(MIGRATIONS[index]);
    db.exec('PRAGMA user_version = 28');
    db.run('INSERT INTO customers (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)', ['c1', 'Ayşe', NOW, NOW]);
    db.run('INSERT INTO orders (id, customer_id, number, status, order_date, updated_at) VALUES (?, ?, ?, ?, ?, ?)', ['o1', 'c1', 1, 'measuring', NOW, NOW]);

    migrate(db);

    expect(CURRENT_SCHEMA_VERSION).toBe(29);
    expect(readUserVersion(db)).toBe(29);
    expect(db.all('SELECT id, number, cancelled_at FROM orders')).toEqual([{ id: 'o1', number: 1, cancelled_at: null }]);
    expect(loadAll(db).orders[0].cancelledAt).toBeNull();
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    migrate(db);
    expect(readUserVersion(db)).toBe(29);
  });
});
