import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-09T10:00:00.000Z';

function userVersion(db: Db): number {
  return db.all<{ user_version: number }>('PRAGMA user_version')[0].user_version;
}

function tableNames(db: Db): string[] {
  return db
    .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .map((row) => row.name);
}

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** FK zincirini tam kuran en küçük veri: müşteri → sipariş → oda → pencere → parça. */
function seedWindow(db: Db): void {
  insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });
  insert(db, 'orders', {
    id: 'o1',
    customer_id: 'c1',
    number: 1,
    status: 'draft',
    order_date: NOW,
    updated_at: NOW,
  });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', {
    id: 'w1',
    room_id: 'r1',
    order_id: 'o1',
    sort_index: 0,
    canvas_x: 0,
    canvas_y: 0,
    updated_at: NOW,
  });
  insert(db, 'width_segments', {
    id: 's1',
    window_id: 'w1',
    order_id: 'o1',
    sort_index: 0,
    kind: 'glass',
    updated_at: NOW,
  });
}

function layer(overrides: Record<string, SqlValue>): Record<string, SqlValue> {
  return {
    id: 'p1',
    window_id: 'w1',
    order_id: 'o1',
    sort_index: 0,
    type: 'tul',
    updated_at: NOW,
    ...overrides,
  };
}

function freshDb(): Db {
  const db = openNodeDb();
  migrate(db);
  return db;
}

describe('migrate', () => {
  it('boş veritabanını v1e getirir ve bütün tablolar oluşur', () => {
    const db = openNodeDb();
    expect(userVersion(db)).toBe(0);

    migrate(db);

    expect(userVersion(db)).toBe(MIGRATIONS.length);
    expect(userVersion(db)).toBe(31);
    expect(tableNames(db)).toEqual([
      'app_meta',
      'brands',
      'contract_clauses',
      'customers',
      'fabric_prices',
      'fabrics',
      'layer_addons',
      'addon_prices',
      'layer_prices',
      'order_contracts',
      'order_item_prices',
      'order_items',
      'order_payments',
      'order_prices',
      'orders',
      'pleat_types',
      'product_layers',
      'product_variants',
      'rooms',
      'rustik_attachments',
      'shop_settings',
      'variant_prices',
      'width_segments',
      'windows',
    ].sort());
  });

  it('ikinci çağrı no-op: sürüm aynı, şema yeniden kurulmaz, veri yerinde', () => {
    const db = freshDb();
    insert(db, 'customers', { id: 'c1', name: 'Ayşe', created_at: NOW, updated_at: NOW });

    expect(() => migrate(db)).not.toThrow();

    expect(userVersion(db)).toBe(31);
    expect(db.all('SELECT id FROM customers')).toHaveLength(1);
  });

  it('işlem yarıda çökerse şema ve sürüm birlikte geri sarılır', () => {
    const db = openNodeDb();
    expect(() =>
      db.transaction(() => {
        db.exec(MIGRATIONS[0]);
        db.exec('PRAGMA user_version = 1');
        throw new Error('çöktü');
      }),
    ).toThrow('çöktü');

    expect(tableNames(db)).toEqual([]);
    expect(userVersion(db)).toBe(0);
  });
});

describe('şema CHECK kısıtları', () => {
  it('tülde side dolu reddedilir', () => {
    const db = freshDb();
    seedWindow(db);
    expect(() => insert(db, 'product_layers', layer({ type: 'tul', side: 'left' }))).toThrow();
  });

  it('fonda side boş reddedilir', () => {
    const db = freshDb();
    seedWindow(db);
    expect(() =>
      insert(db, 'product_layers', layer({ type: 'fon', side: null })),
    ).toThrow();
  });

  it('fonda side dolu kabul edilir', () => {
    const db = freshDb();
    seedWindow(db);
    expect(() =>
      insert(db, 'product_layers', layer({ type: 'fon', side: 'left' })),
    ).not.toThrow();
  });

  it('tülde segment_id dolu reddedilir', () => {
    const db = freshDb();
    seedWindow(db);
    expect(() => insert(db, 'product_layers', layer({ type: 'tul', segment_id: 's1' }))).toThrow();
  });

  it('storda segment_id dolu kabul edilir', () => {
    const db = freshDb();
    seedWindow(db);
    expect(() =>
      insert(db, 'product_layers', layer({ type: 'stor', segment_id: 's1' })),
    ).not.toThrow();
  });

  it("kind = 'door' reddedilir", () => {
    const db = freshDb();
    seedWindow(db);
    expect(() =>
      insert(db, 'width_segments', {
        id: 's2',
        window_id: 'w1',
        order_id: 'o1',
        sort_index: 1,
        kind: 'door',
        updated_at: NOW,
      }),
    ).toThrow();
  });
});

describe('yabancı anahtar', () => {
  it('olmayan room_id ile pencere reddedilir', () => {
    const db = freshDb();
    expect(() =>
      insert(db, 'windows', {
        id: 'w1',
        room_id: 'yok',
        order_id: 'o1',
        sort_index: 0,
        canvas_x: 0,
        canvas_y: 0,
        updated_at: NOW,
      }),
    ).toThrow();
  });
});

describe('boş ölçü NULL', () => {
  it('ölçü kolonlarına NULL yazılır ve NULL okunur (0 değil)', () => {
    const db = freshDb();
    seedWindow(db);
    insert(db, 'product_layers', layer({ type: 'stor', segment_id: 's1' }));

    const window = db.all<{ left_height: number | null; right_height: number | null }>(
      'SELECT left_height, right_height FROM windows WHERE id = ?',
      ['w1'],
    )[0];
    const segment = db.all<{ width: number | null }>(
      'SELECT width FROM width_segments WHERE id = ?',
      ['s1'],
    )[0];
    const product = db.all<{ width: number | null; height: number | null }>(
      'SELECT width, height FROM product_layers WHERE id = ?',
      ['p1'],
    )[0];

    expect(window.left_height).toBeNull();
    expect(window.right_height).toBeNull();
    expect(segment.width).toBeNull();
    expect(product.width).toBeNull();
    expect(product.height).toBeNull();
  });
});
