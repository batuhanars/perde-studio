import type { Db } from '@shared/persistence/db';
import { TABLES_PARENT_FIRST } from '@shared/persistence/rows';

/**
 * Çıkış Yap yerel silmesi (Kimlik K6, contract §1 madde 5b). DOĞRUDAN SQL: persister/store farkı üzerinden
 * DEĞİL. Persister'dan geçen silme tombstone (`deleted = 1`, `sync_pending = 1`) üretir ve buluta "sil" diye
 * gider; burada satırlar fiziksel olarak kalkar, hiçbir işaret bırakmaz. Çağıran ardından `reloadFromDb`
 * ile store'ları boşaltır (persister tabanı boş yüklemeye çekilir).
 */

const LAST_BACKUP_KEY = 'last_backup_at';

/**
 * Tek işlemde: bütün senkron tablolar (çocuk önce, FK) + `app_meta.last_backup_at`. `afterDelete` aynı işlemin
 * içinde çalışır; atarsa silme geri sarılır. `snapshot_at` kalır.
 */
export function wipeLocalData(db: Db, afterDelete: () => void = () => {}): void {
  db.transaction(() => {
    for (const table of [...TABLES_PARENT_FIRST].reverse()) {
      db.exec(`DELETE FROM main.${table}`);
    }
    db.run('DELETE FROM main.app_meta WHERE key = ?', [LAST_BACKUP_KEY]);
    afterDelete();
  });
}

/** Herhangi bir tabloda gönderilmemiş (`sync_pending = 1`, silinmişler dahil) satır var mı. */
export function hasPendingRows(db: Db): boolean {
  return TABLES_PARENT_FIRST.some(
    (table) => db.all<{ one: number }>(`SELECT 1 AS one FROM ${table} WHERE sync_pending = 1 LIMIT 1`).length > 0,
  );
}
