import type { LocalRowEntry } from './pushPayload';

/**
 * İptal sipariş yazma kapısı (Teslim Revize BE2): web panelinin sipariş yazmaları tek yerden geçer ve iptal
 * (`cancelled_at` dolu) siparişe dokunan yazım reddedilir. Saf mantık; panel `useCompanyWrite` ve ölçü düzenleyici
 * bunu çağırır. Tablet store'u kendi korumasına sahiptir (`isOrderIdLocked`).
 *
 * Bir satır bir siparişi hedefler: `orders` / `order_contracts` satırında `id`, diğer her sipariş alt tablosunda
 * `order_id`. İptal siparişe yazım şu durumlarda geçer (iptal sipariş yine de yönetilebilir olsun diye):
 * - iptali geri alma (`orders` satırı `cancelled_at = null`),
 * - arşivleme / arşivden çıkarma / silme: aynı yığında o siparişin `orders` satırı yalnız `archived_at` ya da
 *   `deleted` değiştiriyorsa (silmedeki alt tablo mezar taşları dahil).
 */
export function cancelledOrderIdsHit(rows: readonly LocalRowEntry[], cancelledIds: ReadonlySet<string>): string[] {
  if (cancelledIds.size === 0) return [];
  const targetOf = (entry: LocalRowEntry): string | null => {
    const row = entry.row as unknown as Record<string, unknown>;
    if (entry.table === 'orders' || entry.table === 'order_contracts') return entry.id;
    return typeof row.order_id === 'string' ? row.order_id : null;
  };
  const allowed = new Set<string>();
  for (const entry of rows) {
    if (entry.table !== 'orders' || !cancelledIds.has(entry.id)) continue;
    const row = entry.row as unknown as Record<string, unknown>;
    const before = entry.before as unknown as Record<string, unknown> | undefined;
    const uncancel = row.cancelled_at === null;
    const lifecycleOnly =
      before !== undefined &&
      Object.keys(row).every((key) => key === 'archived_at' || key === 'cancelled_at' || row[key] === before[key]) &&
      row.cancelled_at === before.cancelled_at;
    if (uncancel || lifecycleOnly || entry.deleted === 1) allowed.add(entry.id);
  }
  const hit = new Set<string>();
  for (const entry of rows) {
    const target = targetOf(entry);
    if (target !== null && cancelledIds.has(target) && !allowed.has(target)) hit.add(target);
  }
  return [...hit];
}
