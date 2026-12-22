import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import type { Db, SqlValue } from '@shared/persistence/db';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { openNodeDb } from './testing/nodeDb';
import { FIXTURE, IDS, NOW, seedFixture } from './testing/syncFixture';

// Teslim Revize BB: migration v28 (marka tablosu + fabrics.brand_id), yerelde veri göçü yok.

type Row = Record<string, SqlValue>;

function insert(db: Db, table: string, row: Row): void {
  const columns = Object.keys(row);
  db.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((column) => row[column]),
  );
}

function v27Db(): Db {
  const db = openNodeDb();
  for (let index = 0; index < 27; index += 1) db.exec(MIGRATIONS[index]);
  db.exec('PRAGMA user_version = 27');
  insert(db, 'fabrics', { id: 'f1', brand: 'Taç', model: 'Gold', color: 'V2', unit: 'mt', created_at: NOW, updated_at: NOW });
  insert(db, 'fabrics', { id: 'f2', brand: 'taç', model: 'Silver', unit: 'mt', created_at: NOW, updated_at: NOW, deleted: 1 });
  return db;
}

describe('migration v28 (Teslim Revize BB): marka tablosu', () => {
  it('v27 -> v28: veri yerinde, brands boş, fabrics.brand_id hepsinde NULL (yerel göç yok)', () => {
    const db = v27Db();
    expect(readUserVersion(db)).toBe(27);

    migrate(db);

    expect(CURRENT_SCHEMA_VERSION).toBe(29);
    expect(readUserVersion(db)).toBe(29);
    expect(db.all<{ n: number }>('SELECT COUNT(*) AS n FROM brands')[0].n).toBe(0);
    expect(db.all<Row>('SELECT id, brand, model, brand_id, deleted FROM fabrics ORDER BY id')).toEqual([
      { id: 'f1', brand: 'Taç', model: 'Gold', brand_id: null, deleted: 0 },
      { id: 'f2', brand: 'taç', model: 'Silver', brand_id: null, deleted: 1 },
    ]);
    expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
    expect(loadAll(db).fabrics.map((fabric) => fabric.brandId)).toEqual([null]);
  });

  it('brands: senkron sütunları var, boş değerler NULL, bekleyen işaret 0/1 dışını reddeder', () => {
    const db = openNodeDb();
    migrate(db);
    const names = db.all<{ name: string }>('PRAGMA table_info(brands)').map((column) => column.name);
    expect(names).toEqual(
      expect.arrayContaining(['id', 'firm_id', 'name', 'supplier_name', 'phone', 'email', 'address', 'note', 'created_at', 'archived_at', 'updated_at', 'deleted', 'sync_pending', 'sync_rev', 'sync_changed_at']),
    );
    insert(db, 'brands', { id: 'b1', name: 'Taç', created_at: NOW, updated_at: NOW });
    expect(db.all<Row>('SELECT supplier_name, phone, email, address, note, archived_at FROM brands')[0]).toEqual({
      supplier_name: null,
      phone: null,
      email: null,
      address: null,
      note: null,
      archived_at: null,
    });
    expect(() => db.run("UPDATE brands SET sync_pending = 2 WHERE id = 'b1'", [])).toThrow();
  });

  it('ikinci migrate no-op', () => {
    const db = v27Db();
    migrate(db);
    const before = db.all('SELECT * FROM fabrics ORDER BY id');
    migrate(db);
    expect(readUserVersion(db)).toBe(29);
    expect(db.all('SELECT * FROM fabrics ORDER BY id')).toEqual(before);
  });

  describe('yedek', () => {
    let tmpDir: string;
    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v28-'));
    });
    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('markalı yedek: markalar ve kumaşın marka bağı yedeğe yazılır, geri yüklenince yerinde', () => {
      const source = openNodeDb();
      migrate(source);
      seedFixture(source);
      const file = path.join(tmpDir, 'yedek-v28.db');
      writeBackupFile(source, file, NOW);

      const candidate = openNodeDb(file);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true });
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      restoreFromFile(live, file, NOW);

      const state = loadAll(live);
      expect(state.brands).toEqual([
        {
          id: IDS.brand,
          name: 'Marka',
          supplierName: 'Örnek Tedarik Ltd.',
          phone: '0500 000 00 01',
          email: null,
          address: null,
          note: 'Deneme',
          createdAt: NOW,
          archivedAt: null,
        },
      ]);
      expect(state.fabrics[0].brandId).toBe(IDS.brand);
      expect(FIXTURE.brands).toHaveLength(1);
    });

    it('markasız eski yedek (v27): incelenince v28e çıkar, çökmeden geri yüklenir; markalar boş, brand_id NULL', () => {
      const old = v27Db();
      old.run("INSERT INTO app_meta (key, value) VALUES ('snapshot_at', ?)", [NOW]);
      const file = path.join(tmpDir, 'yedek-v27.db');
      old.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
      old.close();

      const candidate = openNodeDb(file);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true });
      expect(readUserVersion(candidate)).toBe(29);
      candidate.close();

      const live = openNodeDb();
      migrate(live);
      seedFixture(live); // geri yükleme mevcut marka satırlarını da siler
      restoreFromFile(live, file, NOW);

      const state = loadAll(live);
      expect(state.brands).toEqual([]);
      expect(state.fabrics.map((fabric) => [fabric.model, fabric.brandId])).toEqual([['Gold', null]]);
    });
  });
});
