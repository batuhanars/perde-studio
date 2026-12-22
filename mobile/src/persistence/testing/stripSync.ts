/**
 * Senkron sütunlarını (v26) atar: v25 ve öncesi şemadan "veri bire bir korunur" karşılaştıran eski migration
 * testleri ham `SELECT *` dökümlerini bu sütunlar olmadan karşılaştırır (sütunlar v26'da varsayılanla eklenir). `cancelled_at` (v29, Teslim Revize BE) de atılır.
 */
export function stripSync<T extends Record<string, unknown>>(
  rows: readonly T[],
): Omit<T, 'sync_pending' | 'sync_rev' | 'sync_changed_at' | 'cancelled_at'>[] {
  return rows.map((row) => {
    const { sync_pending: _pending, sync_rev: _rev, sync_changed_at: _changedAt, cancelled_at: _cancelled, ...rest } = row;
    return rest;
  });
}
