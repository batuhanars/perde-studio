import type { RouteLocationRaw } from 'vue-router'
import { istanbulToday } from '@/lib/dates'
import type { AppNotification } from '@/types/api'

/**
 * Bildirimin götürdüğü yer (zil ve sade Bildirimler ekranı aynı fonksiyon): sipariş bildirimi siparişe, abonelik
 * paketlere, destek cevabı talebe. Takvim bildirimleri takvime; sade görünümde kaydın gününe (bildirimin günüdür).
 * Telefon bildirimi günü taşımaz: `createdAt` yerine `id` gider, gün Takvim'de listeden bulunur. Yeri olmayanda `null`.
 */
export function notificationTarget(
  item: Pick<AppNotification, 'kind' | 'orderId' | 'refId'> &
    Partial<Pick<AppNotification, 'createdAt'>> & { id?: string | null },
  light: boolean,
): RouteLocationRaw | null {
  const day = (): { day?: string; notice?: string } => {
    if (!light) return {}
    if (item.createdAt) return { day: istanbulToday(new Date(item.createdAt)) }
    return item.id ? { notice: item.id } : {}
  }
  switch (item.kind) {
    case 'delivery_due':
    case 'items_missing':
    case 'delivery_overdue':
    case 'installation_due':
      return item.orderId === null ? null : { name: 'order', params: { id: item.orderId } }
    case 'subscription_expiring':
    case 'subscription_expired':
      return { name: 'packages' }
    case 'agenda_today':
      return { name: 'calendar', query: day() }
    case 'appointment_soon':
      // Montaj hatırlatmasının işi vardır (TM1).
      if (item.orderId !== null) return { name: 'order', params: { id: item.orderId } }
      return {
        name: 'calendar',
        query: { ...day(), ...(item.refId ? { entry: item.refId } : {}) },
      }
    case 'support_reply':
      return item.refId === null ? null : { name: 'support-thread', params: { id: item.refId } }
    default:
      return null
  }
}
