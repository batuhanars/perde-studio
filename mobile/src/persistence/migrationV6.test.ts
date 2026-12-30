import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { ORDERS_WITH_PRICES, LAYERS_WITH_PRICES } from './testing/priceViews';

const NOW = '2026-10-13T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** İlk `version` migration uygulanmış veritabanı; sipariş, ölçü, fiyat (v3), iskonto/kapora/kalem (v4), kilit (v5), pay ayarı (v3) dolu. */
function seededDb(version: 1 | 2 | 3 | 4 | 5): Db {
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
  if (version >= 4) {
    order.discount = 22348;
    order.deposit = 73500;
  }
  if (version >= 5) order.locked_at = NOW;
  insert(db, 'orders', order);
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 1, canvas_y: 2, updated_at: NOW });
  insert(db, 'width_segments', {
    id: 's1',
    window_id: 'w1',
    sort_index: 0,
    kind: 'wall',
    width: 180,
    updated_at: NOW,
  });
  const layer: Record<string, SqlValue> = { id: 'pt', window_id: 'w1', sort_index: 0, type: 'tul', updated_at: NOW };
  if (version >= 3) {
    layer.quantity = 9.71;
    layer.unit_price = 670;
    insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 20, updated_at: NOW });
  }
  insert(db, 'product_layers', layer);
  return db;
}

describe.each([1, 2, 3, 4, 5] as const)('migration v6: v%i -> v6', (from) => {
  it('güncel sürüme çıkar; sipariş, ölçü, fiyat, iskonto/kapora, kilit, pay yerinde; firma kolonları NULL', () => {
    const db = seededDb(from);
    migrate(db);

    expect(readUserVersion(db)).toBe(34);

    const order = db.all<Record<string, SqlValue>>(ORDERS_WITH_PRICES)[0];
    expect(order.id).toBe('o1');
    expect(order.discount).toBe(from >= 4 ? 22348 : null);
    expect(order.deposit).toBe(from >= 4 ? 73500 : null);
    // Eksik işin eski kilidi v32'de açılır (MT §8).
    expect(order.locked_at).toBeNull();

    const segment = db.all<Record<string, SqlValue>>('SELECT * FROM width_segments')[0];
    expect(segment.width).toBe(180);
    expect(segment.kind).toBe('wall');

    const layer = db.all<Record<string, SqlValue>>(LAYERS_WITH_PRICES)[0];
    expect(layer.quantity).toBe(from >= 3 ? 9.71 : null);
    expect(layer.unit_price).toBe(from >= 3 ? 670 : null);

    const settings = db.all<Record<string, SqlValue>>('SELECT * FROM shop_settings');
    if (from >= 3) {
      expect(settings).toHaveLength(1);
      expect(settings[0].fabric_allowance_cm).toBe(20);
      expect(settings[0].shop_name).toBeNull();
      expect(settings[0].shop_address).toBeNull();
      expect(settings[0].shop_phone).toBeNull();
    } else {
      expect(settings).toHaveLength(0);
    }
  });

  it('ikinci migrate no-op', () => {
    const db = seededDb(from);
    migrate(db);
    migrate(db);
    expect(readUserVersion(db)).toBe(34);
    expect(db.all('SELECT id FROM orders')).toHaveLength(1);
  });
});
