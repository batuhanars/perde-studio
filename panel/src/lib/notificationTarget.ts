import type { RouteLocationRaw } from 'vue-router'
import type { AppNotification } from '@/types/api'

/**
 * Bildirimin götürdüğü yer (zil ve sade Bildirimler ekranı aynı fonksiyon): sipariş bildirimi siparişe, abonelik
 * paketlere, destek cevabı talebe. Takvim bildirimleri sade görünümde Bugün'e. Götürecek yeri olmayanda `null`.
 */
export function notificationTarget(
  item: Pick<AppNotification, 'kind' | 'orderId' | 'refId'>,
  light: boolean,
): RouteLocationRaw | null {
  switch (item.kind) {
    case 'delivery_due':
    case 'items_missing':
    case 'delivery_overdue':
      return item.orderId === null ? null : { name: 'order', params: { id: item.orderId } }
    case 'subscription_expiring':
    case 'subscription_expired':
      return { name: 'packages' }
    case 'agenda_today':
      return { name: light ? 'home' : 'calendar' }
    case 'appointment_soon':
      return {
        name: light ? 'home' : 'calendar',
        query: item.refId ? { entry: item.refId } : {},
      }
    case 'support_reply':
      return item.refId === null ? null : { name: 'support-thread', params: { id: item.refId } }
    default:
      return null
  }
}
