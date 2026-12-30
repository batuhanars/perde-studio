import { hasJobContent } from './jobPage';
import { completedOrder, type Order } from './order';
import { orderMissingRows } from './orderMissing';

/**
 * Montaj ve Tamamlandı öncesinde kilitlenmiş iş (MT §8): `lockedAt` o gün "tamamlandı" demekti. Sunucudaki karşılığı
 * `20270114000000_installation_completion.sql`; ortak örnekler `supabase/tests/installation_completion.test.sql`.
 *
 * - Eksiği olmayan: kilit gününde montajla tamamlandı.
 * - Eksiği olan ya da boş, sözleşme kaydı yok: açık işe döner.
 * - Eksiği olan ya da boş, sözleşme kaydı var: onaylanmış kalır.
 * İptal, açık ya da zaten tamamlanmış işte aynı nesne döner.
 */
export function legacyLockedOrder(order: Order): Order {
  if (order.lockedAt === null || order.cancelledAt !== null || order.completedAt !== null) return order;
  if (hasJobContent(order) && orderMissingRows(order).length === 0) return completedOrder(order, order.lockedAt, 'installed');
  return order.contract === null ? { ...order, lockedAt: null } : order;
}
