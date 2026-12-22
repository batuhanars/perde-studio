import type { Db, SqlValue } from '@shared/persistence/db';
import { MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';

const NOW = '2026-10-09T10:00:00.000Z';

function insert(db: Db, table: string, row: Record<string, SqlValue>): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

/** İlk `version` migration uygulanmış (v1 ya da v2) veritabanı; bütün tip ve kolonları dolu katmanlarla. */
function seededOldDb(version: 1 | 2): Db {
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
    updated_at: NOW,
  });
  insert(db, 'rooms', { id: 'r1', order_id: 'o1', sort_index: 0, name: 'Salon', updated_at: NOW });
  insert(db, 'windows', { id: 'w1', room_id: 'r1', sort_index: 0, canvas_x: 1.5, canvas_y: 0, updated_at: NOW });
  insert(db, 'width_segments', {
    id: 's1',
    window_id: 'w1',
    sort_index: 0,
    kind: 'glass',
    width: 92.5,
    note: 'çift cam',
    updated_at: NOW,
  });
  insert(db, 'product_layers', { id: 'pt', window_id: 'w1', sort_index: 0, type: 'tul', note: 'tül notu', updated_at: NOW });
  insert(db, 'product_layers', {
    id: 'pf',
    window_id: 'w1',
    sort_index: 1,
    type: 'fon',
    side: 'left',
    has_rustik: 1,
    width: 180,
    height: 255,
    note: 'fon notu',
    updated_at: NOW,
  });
  insert(db, 'product_layers', {
    id: 'ps',
    window_id: 'w1',
    sort_index: 2,
    type: 'stor',
    segment_id: 's1',
    width: 90,
    updated_at: NOW,
    deleted: 1,
  });
  return db;
}

type LayerRow = Record<string, SqlValue>;

function layers(db: Db): LayerRow[] {
  return db.all<LayerRow>('SELECT * FROM product_layers ORDER BY sort_index');
}

/** v27'den sonra: fiyat `layer_prices`ta; eski testlerin `unit_price` beklentisi birleştirilerek korunur. */
function layersAfter(db: Db): LayerRow[] {
  return db.all<LayerRow>(
    'SELECT p.*, lp.unit_price AS unit_price FROM product_layers p LEFT JOIN layer_prices lp ON lp.id = p.id ORDER BY p.sort_index',
  );
}

describe.each([1, 2] as const)('migration v3: v%i -> v3', (from) => {
  it('sürüm 3 olur; eski katmanlar bütün kolonlarıyla korunur, yeni kolonlar NULL/0', () => {
    const db = seededOldDb(from);
    const before = layers(db);
    expect(before).toHaveLength(3);

    migrate(db);

    expect(readUserVersion(db)).toBe(28);
    // v11: canlı fonun rustiği ayrı bir satıra dönüşür (sona eklenir); eski üç satır aynı kalır.
    const afterAll = layersAfter(db);
    expect(afterAll).toHaveLength(4);
    expect(afterAll[3]).toMatchObject({ type: 'rustik', window_id: 'w1', sort_index: 3 });
    const after = afterAll.slice(0, 3);
    for (const [index, row] of after.entries()) {
      const old = before[index];
      // `has_rustik` v11'de kalktı (rustik ürününe taşındı).
      for (const column of Object.keys(old)) {
        if (column !== 'has_rustik') expect(row[column]).toStrictEqual(old[column]);
      }
      expect(row.fabric_id).toBeNull();
      expect(row.pleat_type_id).toBeNull();
      expect(row.quantity).toBeNull();
      expect(row.quantity_manual).toBe(0);
      expect(row.unit_price).toBeNull();
    }
    expect(after.map((row) => row.note)).toEqual(['tül notu', 'fon notu', null]);
    expect(after[1]).toMatchObject({ side: 'left', width: 180, height: 255 });
    expect(after[2]).toMatchObject({ segment_id: 's1', deleted: 1 }); // tombstone da taşındı
  });

  it('diğer tablolar dokunulmadan kalır; index yeniden kuruldu; yeni tablolar boş', () => {
    const db = seededOldDb(from);
    migrate(db);

    expect(db.all('SELECT id FROM customers')).toHaveLength(1);
    expect(db.all('SELECT id FROM width_segments')).toHaveLength(1);
    expect(
      db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_product_layers_window'"),
    ).toHaveLength(1);
    for (const table of ['fabrics', 'pleat_types', 'shop_settings']) {
      expect(db.all(`SELECT * FROM ${table}`)).toEqual([]);
    }
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
  });

  it('guneslik satırı yazılabilir; geçersiz tip hâlâ reddedilir', () => {
    const db = seededOldDb(from);
    migrate(db);

    expect(() =>
      insert(db, 'product_layers', { id: 'pg', window_id: 'w1', order_id: 'o1', sort_index: 3, type: 'guneslik', updated_at: NOW }),
    ).not.toThrow();
    expect(() =>
      insert(db, 'product_layers', { id: 'px', window_id: 'w1', order_id: 'o1', sort_index: 4, type: 'kornis', updated_at: NOW }),
    ).toThrow();
    // eski kurallar duruyor: güneşlikte side ve segment_id dolu olamaz
    expect(() =>
      insert(db, 'product_layers', {
        id: 'py',
        window_id: 'w1',
        order_id: 'o1',
        sort_index: 5,
        type: 'guneslik',
        side: 'left',
        updated_at: NOW,
      }),
    ).toThrow();
    expect(() =>
      insert(db, 'product_layers', {
        id: 'pz',
        window_id: 'w1',
        order_id: 'o1',
        sort_index: 6,
        type: 'guneslik',
        segment_id: 's1',
        updated_at: NOW,
      }),
    ).toThrow();
  });

  it('fiyat kolonları yazılır; olmayan kumaş/pile FK ile reddedilir', () => {
    const db = seededOldDb(from);
    migrate(db);
    insert(db, 'fabrics', { id: 'f1', brand: 'Taç', model: 'Gold', unit: 'mt', created_at: NOW, updated_at: NOW });
    insert(db, 'pleat_types', { id: 'pl1', sort_index: 0, name: "3'lü", ratio: 3, updated_at: NOW });

    db.run(
      "UPDATE product_layers SET fabric_id = 'f1', pleat_type_id = 'pl1', quantity = 9.71, quantity_manual = 1 WHERE id = 'pt'",
      [],
    );
    db.run("UPDATE layer_prices SET unit_price = 670 WHERE id = 'pt'", []);
    expect(layersAfter(db)[0]).toMatchObject({
      fabric_id: 'f1',
      pleat_type_id: 'pl1',
      quantity: 9.71,
      quantity_manual: 1,
      unit_price: 670,
    });

    expect(() => db.run("UPDATE product_layers SET fabric_id = 'yok' WHERE id = 'pt'", [])).toThrow();
    expect(() => db.run("UPDATE product_layers SET pleat_type_id = 'yok' WHERE id = 'pt'", [])).toThrow();
    expect(() => db.run("UPDATE product_layers SET quantity_manual = 2 WHERE id = 'pt'", [])).toThrow();
  });
});

describe('migration v3: yeni tabloların kısıtları', () => {
  function freshDb(): Db {
    const db = openNodeDb();
    migrate(db);
    return db;
  }

  it('kumaş birimi mt | m2 | adet; fiyat boş (NULL) olabilir', () => {
    const db = freshDb();
    expect(() =>
      insert(db, 'fabrics', { id: 'f1', brand: 'Taç', model: 'Gold', unit: 'adet', created_at: NOW, updated_at: NOW }),
    ).not.toThrow();
    expect(() =>
      insert(db, 'fabrics', { id: 'f2', brand: 'Taç', model: 'Gold', unit: 'kg', created_at: NOW, updated_at: NOW }),
    ).toThrow();
    insert(db, 'fabric_prices', { id: 'f1', updated_at: NOW });
    expect(db.all<{ unit_price: number | null }>("SELECT unit_price FROM fabric_prices WHERE id = 'f1'")[0].unit_price).toBeNull();
  });

  it('pile katsayısı > 0 olmalı', () => {
    const db = freshDb();
    expect(() => insert(db, 'pleat_types', { id: 'p0', sort_index: 0, name: 'A', ratio: 0, updated_at: NOW })).toThrow();
    expect(() => insert(db, 'pleat_types', { id: 'p1', sort_index: 0, name: 'A', ratio: -1, updated_at: NOW })).toThrow();
    expect(() => insert(db, 'pleat_types', { id: 'p2', sort_index: 0, name: 'A', ratio: 2.5, updated_at: NOW })).not.toThrow();
  });

  it('pay >= 0 ya da NULL (girilmedi); 0 geçerli', () => {
    const db = freshDb();
    expect(() => insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: -1, updated_at: NOW })).toThrow();
    expect(() => insert(db, 'shop_settings', { id: 'shop', fabric_allowance_cm: 0, updated_at: NOW })).not.toThrow();
    db.run("UPDATE shop_settings SET fabric_allowance_cm = NULL WHERE id = 'shop'", []);
    expect(db.all<{ fabric_allowance_cm: number | null }>('SELECT fabric_allowance_cm FROM shop_settings')[0].fabric_allowance_cm).toBeNull();
  });
});
