import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { ORDERS_WITH_PRICES, LAYERS_WITH_PRICES, ITEMS_WITH_PRICES } from './testing/priceViews';

const NOW = '2026-10-12T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** İlk `version` migration uygulanmış veritabanı; sipariş, oda, pencere, fiyatlı katman (v3'te) dolu. */
function seededDb(version: 1 | 2 | 3): Db {
  const db = openNodeDb();
  for (let index = 0; index < version; index += 1) db.exec(MIGRATIONS[index]);
  db.exec(`PRAGMA user_version = ${version}`);

  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', {
    id: 'o1',
    customer_id: 'c1',
    number: 1,
    status: 'measuring',
    order_date: NOW,
    delivery_date: '2026-11-01',
    note: 'sipariş notu',
    updated_at: NOW,
  });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 1, canvas_y: 2, updated_at: NOW });
  const layer: Record<string, SqlValue> = {
    id: 'pt',
    window_id: 'w1',
    sort_index: 0,
    type: 'tul',
    updated_at: NOW,
  };
  if (version === 3) {
    layer.quantity = 9.71;
    layer.unit_price = 670;
  }
  insert(db, 'product_layers', layer);
  return db;
}

describe.each([1, 2, 3] as const)('migration v4: v%i -> v4', (from) => {
  it('sürüm 4 olur; eski sipariş, oda, ürün ve fiyat yerinde; iskonto/kapora NULL; order_items boş', () => {
    const db = seededDb(from);
    migrate(db);

    expect(readUserVersion(db)).toBe(30);

    const order = db.all<Record<string, SqlValue>>(ORDERS_WITH_PRICES)[0];
    expect(order.id).toBe('o1');
    expect(order.delivery_date).toBe('2026-11-01');
    expect(order.note).toBe('sipariş notu');
    expect(order.discount).toBeNull();
    expect(order.deposit).toBeNull();

    expect(db.all('SELECT id FROM rooms')).toHaveLength(1);
    expect(db.all('SELECT id FROM windows')).toHaveLength(1);
    const layer = db.all<Record<string, SqlValue>>(LAYERS_WITH_PRICES)[0];
    expect(layer.id).toBe('pt');
    if (from === 3) {
      expect(layer.quantity).toBe(9.71);
      expect(layer.unit_price).toBe(670);
    } else {
      expect(layer.quantity).toBeNull();
      expect(layer.unit_price).toBeNull();
    }
    expect(db.all(ITEMS_WITH_PRICES)).toEqual([]);
  });
});

describe('migration v4: order_items kısıtları', () => {
  function freshDb(): Db {
    const db = seededDb(3);
    migrate(db);
    return db;
  }
  const item = (overrides: Record<string, SqlValue> = {}): Record<string, SqlValue> => ({
    id: 'i1',
    order_id: 'o1',
    sort_index: 0,
    name: 'Korniş',
    unit: 'mt',
    updated_at: NOW,
    ...overrides,
  });

  it('miktar ve birim fiyat NULL olabilir (kural 1)', () => {
    const db = freshDb();
    insert(db, 'order_items', item());
    const row = db.all<Record<string, SqlValue>>(ITEMS_WITH_PRICES)[0];
    expect(row.quantity).toBeNull();
    expect(row.unit_price).toBeNull();
    expect(row.deleted).toBe(0);
  });

  it('geçersiz birim ve olmayan sipariş reddedilir', () => {
    const db = freshDb();
    expect(() => insert(db, 'order_items', item({ unit: 'kg' }))).toThrow();
    expect(() => insert(db, 'order_items', item({ order_id: 'yok' }))).toThrow();
  });
});
