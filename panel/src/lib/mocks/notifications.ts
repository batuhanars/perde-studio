import type { AppNotification, NotificationList } from '@/types/api'
import { delay } from './delay'

/** Mock modu için bildirim merkezi: sunucunun `notifications_*` RPC'lerinin bellek içi karşılığı. */
const HOUR_MS = 60 * 60_000
const SEEDED_ORDER_ID = '00000000-0000-4000-8000-000000000010'

function ago(hours: number): string {
  return new Date(Date.now() - hours * HOUR_MS).toISOString()
}

let items: AppNotification[] = [
  {
    id: 'mock-notice-1',
    kind: 'delivery_due',
    orderId: SEEDED_ORDER_ID,
    title: 'Örnek Müşteri, teslime 3 gün kaldı',
    body: '2 ürün henüz mağazada değil: 1 sipariş edilmedi, 1 imalatta',
    createdAt: ago(2),
    readAt: null,
  },
  {
    id: 'mock-notice-2',
    kind: 'subscription_expiring',
    orderId: null,
    title: 'Aboneliğiniz yakında bitiyor',
    body: 'Bitiş tarihi: 30.12.2026',
    createdAt: ago(26),
    readAt: ago(20),
  },
]

export async function mockNotificationsList(): Promise<NotificationList> {
  await delay(200)
  return { unreadCount: items.filter((i) => i.readAt === null).length, items }
}

export async function mockNotificationsMarkRead(ids: string[] | null): Promise<void> {
  await delay(150)
  const at = new Date().toISOString()
  items = items.map((item) =>
    item.readAt === null && (ids === null || ids.includes(item.id))
      ? { ...item, readAt: at }
      : item,
  )
}
