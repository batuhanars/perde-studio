import { applyPulledRows, applyRowOps } from './applyRowOps';
import { inspectBackup, restoreFromFile, writeBackupFile } from './backup';
import { loadAll } from './loadAll';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrate, readUserVersion } from './migrations';
import { selectPendingRows } from './syncState';
import type { Db } from '@shared/persistence/db';
import type { PulledRows } from '@shared/persistence/pulledRows';
import { CLOUD_SCHEMA_VERSION } from '@shared/sync/schemaVersion';
import { openNodeDb } from './testing/nodeDb';
import { clearPending, FIXTURE, IDS, NOW, seedFixture } from './testing/syncFixture';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Ürün Takibi UT1: migration v31 (supply_ordered_at), yalnız ADD COLUMN.

const TABLES = ['product_layers', 'layer_addons', 'order_items'] as const;
const DATE = '2026-12-20T09:00:00.000Z';

const dates = (db: Db, table: string) => db.all<{ supply_ordered_at: string | null }>(`SELECT supply_ordered_at FROM ${table}`).map((row) => row.supply_ordered_at);

function migrated(): Db {
  const db = openNodeDb();
  migrate(db);
  seedFixture(db);
  clearPending(db);
  return db;
}

const pulledItem = (value: string | null): PulledRows => ({ order_items: [{ row: { ...FIXTURE.order_items[0], supply_ordered_at: value }, deleted: false }] });
const itemDate = (db: Db) => db.all<{ supply_ordered_at: string | null }>('SELECT supply_ordered_at FROM order_items WHERE id = ?', [IDS.item])[0].supply_ordered_at;

describe('migration v31 (Ürün Takibi)', () => {
  it('v30 -> v31: üç tabloya boş sütun; sürüm bulutla aynı', () => {
    const db = openNodeDb();
    for (let index = 0; index < 30; index += 1) db.exec(MIGRATIONS[index]);
    db.exec('PRAGMA user_version = 30');
    db.exec(
      `INSERT INTO customers (id, name, created_at, updated_at) VALUES ('c', 'A', '${NOW}', '${NOW}');
       INSERT INTO orders (id, customer_id, number, status, order_date, updated_at) VALUES ('o', 'c', 1, 'measuring', '${NOW}', '${NOW}');
       INSERT INTO order_items (id, order_id, sort_index, name, unit, updated_at) VALUES ('i', 'o', 0, 'K', 'adet', '${NOW}');`,
    );
    migrate(db);
    expect(CURRENT_SCHEMA_VERSION).toBe(34);
    expect(CLOUD_SCHEMA_VERSION).toBe(34);
    expect(readUserVersion(db)).toBe(34);
    for (const table of TABLES) {
      expect(db.all<{ name: string }>(`PRAGMA table_info(${table})`).map((column) => column.name)).toContain('supply_ordered_at');
    }
    expect(dates(db, 'order_items')).toEqual([null]);
    expect(loadAll(db).orders[0].items[0].supplyOrderedAt).toBeNull();
  });

  it('çekilen tarih yazılır; yerel güncelleme (bayat değerle bile) üzerine yazmaz', () => {
    const db = migrated();
    expect(applyPulledRows(db, pulledItem(DATE), NOW)).toBe(1);
    expect(itemDate(db)).toBe(DATE);
    applyRowOps(db, [{ kind: 'upsert', table: 'order_items', row: { ...FIXTURE.order_items[0], supply_status: 'in_shop', supply_ordered_at: null } }], NOW);
    expect(itemDate(db)).toBe(DATE);
    // Bekleyen satır gönderime sütunla okunur; buluta giden satırdan `toCloud` çıkarır.
    expect(selectPendingRows(db).map((pending) => pending.table)).toEqual(['order_items']);
  });

  it('v30 yedeği yüklenir: aday v31e çıkar, geri yüklenince tarih boş', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'perde-v31-'));
    const open: Db[] = [];
    try {
      const file = path.join(directory, 'v30.db');
      const source = migrated();
      // Güncel kapıdan yazılan fixture'dan v31 sütunlarını kaldır: gerçek bir v30 dosyası.
      for (const table of TABLES) source.exec(`ALTER TABLE ${table} DROP COLUMN supply_ordered_at`);
      for (const column of ['installation_on', 'completed_at', 'completion_kind', 'on_hold_at', 'on_hold_note', 'deposit_on', 'installation_time']) source.exec(`ALTER TABLE orders DROP COLUMN ${column}`);
      source.exec('PRAGMA user_version = 30');
      writeBackupFile(source, file, NOW);

      const candidate = openNodeDb(file);
      open.push(candidate);
      expect(inspectBackup(candidate)).toMatchObject({ ok: true });
      expect(readUserVersion(candidate)).toBe(34);
      candidate.close();
      open.pop();

      const live = openNodeDb(path.join(directory, 'live.db'));
      open.push(live);
      migrate(live);
      restoreFromFile(live, file, NOW);
      expect(dates(live, 'order_items')).toEqual([null]);
      expect(dates(live, 'product_layers').length).toBeGreaterThan(0);
    } finally {
      for (const db of open) db.close();
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
