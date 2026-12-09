import { measurementRouteDecision } from '@shared/domain/order';

/**
 * Bildirime dokunma kararı (Teslim Revize AK): saf, `expo-notifications`tan habersiz. Bildirim verisinden sipariş
 * kimliğini okur ve gidilecek yolu verir.
 */

/** Bildirim verisi (`{ orderId }`) geçerliyse sipariş kimliği, değilse `null`. */
export function orderIdFromReminderData(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const orderId = (data as { orderId?: unknown }).orderId;
  return typeof orderId === 'string' && orderId !== '' ? orderId : null;
}

/**
 * Dokununca açılacak yol: `/orders/{orderId}/summary`. Sipariş silinmişse ya da arşivliyse `null`: yalnız uygulama
 * açılır, hiçbir yere gidilmez.
 */
export function reminderTapRoute(orders: readonly { id: string; archivedAt: string | null }[], data: unknown): string | null {
  const orderId = orderIdFromReminderData(data);
  if (orderId === null) return null;
  return measurementRouteDecision(orders, orderId) === 'open' ? `/orders/${orderId}/summary` : null;
}

/**
 * Bekleyen bildirim hedefi şimdi açılabilir mi (Teslim Revize AK5). Soğuk açılışta kökteki `<Redirect href="/customers" />`
 * (`router.replace`) kendi hedefine geçene kadar `usePathname()` kök `/`dir; o bitmeden yapılan `push` yönlendirmenin
 * `replace`ine ezilir. Bu yüzden: bekleyen hedef var, yönlendirici hazır ve yol kök DEĞİL. Zamanlayıcı yok, durum bekler.
 */
export function canOpenReminderRoute(pending: string | null, navigationReady: boolean, pathname: string | null | undefined): boolean {
  if (pending === null || !navigationReady) return false;
  return typeof pathname === 'string' && pathname !== '' && pathname !== '/';
}
