import type { Db } from './db';
import { CURRENT_SCHEMA_VERSION, migrate, readUserVersion } from './migrations';
import { TABLE_COLUMNS, type TableName } from './rows';

/**
 * Yedek mantığı (F1-11 contract Y1, Y2, §5b). Yalnız `Db` arayüzünü bilir;
 * dosya sistemi ve Expo paketleri `backupFiles.ts`in işi (Y8).
 */

/** Ebeveynden çocuğa. Silme bunun tersi (FK: `product_layers.segment_id` → `width_segments`). */
const COPY_ORDER: readonly TableName[] = [
  'customers',
  // Katalog `product_layers`tan önce (FK: `fabric_id`, `pleat_type_id`, `variant_id`).
  'fabrics',
  'pleat_types',
  'product_variants',
  'contract_clauses',
  'shop_settings',
  'orders',
  'order_contracts',
  'order_items',
  'order_payments',
  'rooms',
  'windows',
  'width_segments',
  'product_layers',
  'rustik_attachments',
  'layer_addons',
];

/**
 * Yedek birebir kopyadır: tombstone'lar (`deleted = 1`) ve `updated_at` da
 * gelir. `TABLE_COLUMNS` yalnız domain alanlarını taşır, bu üçü eklenir.
 */
const SYNC_COLUMNS = ['firm_id', 'updated_at', 'deleted'] as const;

const SNAPSHOT_KEY = 'snapshot_at';
const LAST_BACKUP_KEY = 'last_backup_at';

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function setMeta(db: Db, key: string, value: string): void {
  db.run('INSERT OR REPLACE INTO main.app_meta (key, value) VALUES (?, ?)', [key, value]);
}

function getMeta(db: Db, key: string): string | null {
  const rows = db.all<{ value: string }>('SELECT value FROM main.app_meta WHERE key = ?', [key]);
  return rows[0]?.value ?? null;
}

/**
 * Canlı veritabanına `snapshot_at` yazar, sonra `VACUUM INTO` (Y1). WAL'daki
 * veriyi görür, tek tutarlı dosya yazar. Hedef var olmamalı (yoksa SQLite hata
 * atar). `VACUUM` işlem içinde çalışmaz: `transaction`a konmaz.
 */
export function writeBackupFile(db: Db, targetPath: string, now: string): void {
  setMeta(db, SNAPSHOT_KEY, now);
  db.exec(`VACUUM INTO ${sqlString(targetPath)}`);
}

export type BackupInspection =
  | { ok: true; snapshotAt: string; customerCount: number; orderCount: number }
  | { ok: false; reason: 'not-backup' | 'newer-version' | 'corrupt' };

function count(db: Db, table: 'customers' | 'orders'): number {
  return db.all<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted = 0`)[0].n;
}

/**
 * Aday dosyayı doğrular (§5b), eskiyse migrate eder. Adayı KAPATMAZ; çağıran
 * kapatır. Sayılar arşivliler dahil, silinmişler hariç.
 */
export function inspectBackup(candidate: Db): BackupInspection {
  let version: number;
  try {
    version = readUserVersion(candidate); // SQLite olmayan dosyada ilk sorgu patlar
  } catch {
    return { ok: false, reason: 'not-backup' };
  }

  try {
    const check = candidate.all<{ integrity_check: string }>('PRAGMA integrity_check');
    if (check.length !== 1 || check[0].integrity_check !== 'ok') return { ok: false, reason: 'corrupt' };
  } catch {
    return { ok: false, reason: 'corrupt' };
  }

  if (version > CURRENT_SCHEMA_VERSION) return { ok: false, reason: 'newer-version' };

  try {
    const tables = new Set(
      candidate
        .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
        .map((row) => row.name),
    );
    if (version < 2 || !['customers', 'orders', 'app_meta'].every((name) => tables.has(name))) {
      return { ok: false, reason: 'not-backup' };
    }
    const snapshotAt = getMeta(candidate, SNAPSHOT_KEY);
    if (snapshotAt === null) return { ok: false, reason: 'not-backup' };

    if (version < CURRENT_SCHEMA_VERSION) migrate(candidate);

    return {
      ok: true,
      snapshotAt,
      customerCount: count(candidate, 'customers'),
      orderCount: count(candidate, 'orders'),
    };
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
}

/**
 * Y2: `ATTACH` → tek işlemde (domain tabloları sil + kopyala + `last_backup_at`)
 * → `DETACH`. Hata atarsa canlı veri değişmemiştir (işlem geri sarılır) ve
 * `backup` bağlantısı bırakılmaz. `foreign_keys` açık kalır. `app_meta` kopyalanmaz:
 * canlı `snapshot_at` yerinde kalır, yalnız `last_backup_at` = `snapshotAt`.
 */
export function restoreFromFile(db: Db, candidatePath: string, snapshotAt: string): void {
  db.exec(`ATTACH DATABASE ${sqlString(candidatePath)} AS backup`);
  try {
    db.transaction(() => {
      for (const table of [...COPY_ORDER].reverse()) {
        db.exec(`DELETE FROM main.${table}`);
      }
      for (const table of COPY_ORDER) {
        const columns = [...TABLE_COLUMNS[table], ...SYNC_COLUMNS].join(', ');
        db.exec(`INSERT INTO main.${table} (${columns}) SELECT ${columns} FROM backup.${table}`);
      }
      setMeta(db, LAST_BACKUP_KEY, snapshotAt);
    });
  } finally {
    db.exec('DETACH DATABASE backup');
  }
}

export function readLastBackupAt(db: Db): string | null {
  return getMeta(db, LAST_BACKUP_KEY);
}

export function writeLastBackupAt(db: Db, at: string): void {
  setMeta(db, LAST_BACKUP_KEY, at);
}
