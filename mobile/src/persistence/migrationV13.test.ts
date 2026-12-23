import { inspectBackup } from './backup';
import type { Db, SqlValue } from '@shared/persistence/db';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { orderMoney } from '@shared/domain/orderSummary';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-11-03T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/**
 * v12 şemasında küçük tablet: açık sipariş (%10 iskonto, aksesuarlı) ve kilitli sipariş
 * (TL iskonto, aksesuarlı); pencere konumları 0,5 / 0 / 2.
 */
function v12Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 12; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 12');

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', {
    id: 'o-open', customer_id: 'c1', number: 1, status: 'measuring', order_date: NOW,
    discount_percent: 10, deposit: 100, updated_at: NOW,
  });
  insert(db, 'orders', {
    id: 'o-lock', customer_id: 'c1', number: 2, status: 'measuring', order_date: NOW,
    discount: 250, locked_at: NOW, updated_at: NOW,
  });
  insert(db, 'rooms', { id: 'r-open', order_id: 'o-open', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'rooms', { id: 'r-lock', order_id: 'o-lock', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r-open', sort_index: 0, canvas_x: 0, canvas_y: 0.5, updated_at: NOW });
  insert(db, 'windows', { id: 'w2', room_id: 'r-open', sort_index: 1, canvas_x: 1.2, canvas_y: 0, updated_at: NOW });
  insert(db, 'windows', { id: 'w3', room_id: 'r-lock', sort_index: 0, canvas_x: 0, canvas_y: 2, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l1', window_id: 'w1', sort_index: 0, type: 'tul', quantity: 1, unit_price: 1000, updated_at: NOW });
  insert(db, 'product_layers', { id: 'l3', window_id: 'w3', sort_index: 0, type: 'tul', quantity: 1, unit_price: 2000, updated_at: NOW });
  insert(db, 'order_items', { id: 'i1', order_id: 'o-open', sort_index: 0, name: 'Korniş', quantity: 2, unit: 'mt', unit_price: 100, updated_at: NOW });
  insert(db, 'order_items', { id: 'i2', order_id: 'o-lock', sort_index: 0, name: 'Korniş', quantity: 3, unit: 'mt', unit_price: 100, updated_at: NOW });
  return db;
}

describe('migration v13: discount_includes_items ve canvas_y x1,7 (Teslim J5, J6)', () => {
  it('v12 -> v13: sürüm 13; bütün siparişler 0 (kilitli dahil), tutarlar aynı', () => {
    const db = v12Db();
    migrate(db);

    expect(readUserVersion(db)).toBe(30);
    expect(CURRENT_SCHEMA_VERSION).toBe(30);
    const orders = loadAll(db).orders;
    expect(orders.map((order) => order.discountIncludesItems)).toEqual([false, false]);
    // Açık: liste 1000, %10 = 100, anlaşılan 900, aksesuar 200 -> 1100 (eski hesap)
    expect(orderMoney(orders.find((order) => order.id === 'o-open')!)).toMatchObject({ discount: 100, grandTotal: 1100 });
    // Kilitli: liste 2000, TL 250, aksesuar 300 -> 2050
    expect(orderMoney(orders.find((order) => order.id === 'o-lock')!)).toMatchObject({ discount: 250, grandTotal: 2050 });
  });

  it('canvas_y: 0 kalır, 0,5 -> 0,85, 2 -> 3,4; canvas_x dokunulmaz', () => {
    const db = v12Db();
    migrate(db);
    const rows = db.all<{ id: string; canvas_x: number; canvas_y: number }>('SELECT id, canvas_x, canvas_y FROM windows ORDER BY id');
    expect(rows.map((row) => row.canvas_y)).toEqual([0.85, 0, 3.4]);
    expect(rows.map((row) => row.canvas_x)).toEqual([0, 1.2, 0]);
  });

  it('ikinci migrate no-op (canvas_y bir daha çarpılmaz); v12 yedeği geri yükleme yolunda v13 e çıkar', () => {
    const db = v12Db();
    insert(db, 'app_meta', { key: 'snapshot_at', value: NOW });
    expect(inspectBackup(db)).toMatchObject({ ok: true, orderCount: 2 });
    expect(readUserVersion(db)).toBe(30);
    migrate(db);
    expect(db.all<{ canvas_y: number }>('SELECT canvas_y FROM windows WHERE id = ?', ['w1'])[0].canvas_y).toBe(0.85);
  });

  it('CHECK: discount_includes_items yalnız 0 ya da 1', () => {
    const db = v12Db();
    migrate(db);
    expect(() => db.run("UPDATE order_prices SET discount_includes_items = 2 WHERE id = 'o-open'", [])).toThrow();
    expect(() => db.run("UPDATE order_prices SET discount_includes_items = 1 WHERE id = 'o-open'", [])).not.toThrow();
  });
});
