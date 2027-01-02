import { formatOrderNumber } from '../domain/order';

/**
 * Silme çakışması (kalıcı silme): bir cihazda silinen müşteriye/odaya başka cihazdan yeni kayıt gelirse sunucu kaydı
 * tutar ve sorar. Açık sorular `sync_pull` cevabının `conflicts` dizisindedir; cevap `sync_conflict_resolve`.
 */
export interface SyncConflict {
  id: string;
  kind: 'customer' | 'room';
  name: string;
  orderId: string;
  orderNumber: number | null;
}

/** Eski sunucuda alan yoktur: boş liste. Tanınmayan öğe atlanır. */
export function parseSyncConflicts(value: unknown): SyncConflict[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown): SyncConflict[] => {
    if (typeof item !== 'object' || item === null) return [];
    const row = item as Record<string, unknown>;
    if (typeof row.id !== 'string' || typeof row.order_id !== 'string' || typeof row.name !== 'string') return [];
    if (row.kind !== 'customer' && row.kind !== 'room') return [];
    const number = Number(row.order_number);
    return [{
      id: row.id,
      kind: row.kind,
      name: row.name,
      orderId: row.order_id,
      orderNumber: row.order_number !== null && Number.isInteger(number) ? number : null,
    }];
  });
}

export const CONFLICT_KEEP_LABEL = 'Kalsın';
export const CONFLICT_DELETE_LABEL = 'Yine de Sil';
export const CONFLICT_BUSY_TEXT = 'Şu anda silinemiyor. İş başka bir cihazda açık ya da tamamlanmış olabilir.';

export function conflictText(conflict: SyncConflict): string {
  const job = conflict.orderNumber === null ? '' : ` (İş ${formatOrderNumber(conflict.orderNumber)})`;
  return conflict.kind === 'customer'
    ? `${conflict.name} silinmişti, ama başka bir cihazdan bu müşteriye iş eklendi${job}. Müşteri kalsın mı?`
    : `${conflict.name} odası silinmişti, ama başka bir cihazdan bu odaya pencere eklendi${job}. Oda kalsın mı?`;
}

export function conflictDeleteConfirm(conflict: SyncConflict): { title: string; message: string } {
  return conflict.kind === 'customer'
    ? { title: `${conflict.name} silinsin mi?`, message: 'Müşteri ve bütün işleri silinir. Geri alınamaz.' }
    : { title: `${conflict.name} odası silinsin mi?`, message: 'Oda ve içindeki pencereler silinir. Geri alınamaz.' };
}
