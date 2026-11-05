import { measurementRouteDecision } from '../domain/order';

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
