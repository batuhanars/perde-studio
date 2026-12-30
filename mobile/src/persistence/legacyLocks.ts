import { legacyLockedOrder } from '@shared/domain/legacyCompletion';
import { buildState, type LiveRows } from '@shared/persistence/buildState';
import type { Db } from '@shared/persistence/db';
import { TABLES_PARENT_FIRST } from '@shared/persistence/rows';

/**
 * v32 veri adımı (MT §8): eski kilitli işleri ortak kuralla dönüştürür. `SELECT *`: sonraki sürümlerin sütunu bu
 * adımda henüz yoktur. Satırlar bekleyen işaretlenmez (ilk yükleme hepsini işaretler; senkronlu cihazda tam çekiş
 * sunucudakini yazar); zaten bekleyen satır dönüştürülmüş değerle gider, sunucudaki tamamlanmayı boşaltmaz.
 */
export function completeLegacyLocks(db: Db): void {
  // Sonraki sürümlerin eklediği tablo bu adımda henüz yoktur: boş sayılır.
  const present = new Set(db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").map((row) => row.name));
  const rows = Object.fromEntries(
    TABLES_PARENT_FIRST.map((table) => [table, present.has(table) ? db.all(`SELECT * FROM ${table} WHERE deleted = 0 ORDER BY rowid`) : []]),
  ) as unknown as LiveRows;
  // Okunamayan sözleşme de kayıttır (sunucu kuralı satıra bakar): kilit açılmaz.
  const withContract = new Set(rows.order_contracts.map((row) => row.order_id));
  for (const order of buildState(rows).orders) {
    const next = legacyLockedOrder(order);
    if (next === order || (next.lockedAt === null && withContract.has(order.id))) continue;
    db.run('UPDATE orders SET locked_at = ?, completed_at = ?, completion_kind = ? WHERE id = ?', [
      next.lockedAt,
      next.completedAt,
      next.completionKind,
      next.id,
    ]);
  }
}
