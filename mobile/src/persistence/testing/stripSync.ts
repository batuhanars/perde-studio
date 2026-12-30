/**
 * Senkron sütunlarını (v26) atar: v25 ve öncesi şemadan "veri bire bir korunur" karşılaştıran eski migration
 * testleri ham `SELECT *` dökümlerini bu sütunlar olmadan karşılaştırır (sütunlar v26'da varsayılanla eklenir). `cancelled_at` (v29) ve v32 sütunları da atılır.
 */
export function stripSync<T extends Record<string, unknown>>(
  rows: readonly T[],
): Omit<T, 'sync_pending' | 'sync_rev' | 'sync_changed_at' | 'cancelled_at' | 'installation_on' | 'completed_at' | 'completion_kind' | 'on_hold_at' | 'on_hold_note' | 'deposit_on' | 'installation_time'>[] {
  return rows.map((row) => {
    const { sync_pending: _pending, sync_rev: _rev, sync_changed_at: _changedAt, cancelled_at: _cancelled, installation_on: _installation, completed_at: _completed, completion_kind: _kind, on_hold_at: _held, on_hold_note: _holdNote, deposit_on: _depositOn, installation_time: _installationTime, ...rest } = row;
    return rest;
  });
}
