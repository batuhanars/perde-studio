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
    id: 'mock-notice-support',
    kind: 'support_reply',
    orderId: null,
    refId: 'mock-support-12',
    title: 'Destek talebiniz cevaplandı',
    body: 'Yıllık pakete geçiş',
    createdAt: ago(1),
    readAt: null,
  },
  {
    id: 'mock-notice-announcement',
    kind: 'announcement',
    orderId: null,
    refId: 'mock-announcement-1',
    title: 'Yeni: ürün takibi',
    body: 'Sipariş ettiğiniz ürünleri artık tek tek işaretleyebilirsiniz.\nMağazaya gelenler ve imalatta olanlar ayrı görünür; teslim günü yaklaşınca eksik kalanları zilden hatırlatırız.',
    createdAt: ago(1.5),
    readAt: null,
  },
  {
    id: 'mock-notice-1',
    kind: 'delivery_due',
    orderId: SEEDED_ORDER_ID,
    refId: null,
    title: 'Örnek Müşteri, teslime 3 gün kaldı',
    body: '2 ürün henüz mağazada değil: 1 sipariş edilmedi, 1 imalatta',
    createdAt: ago(2),
    readAt: null,
  },
  {
    id: 'mock-notice-agenda',
    kind: 'agenda_today',
    orderId: null,
    refId: null,
    title: 'Bugün 1 randevunuz var',
    body: '15:00 Montaj · Örnek Mehmet Kaya',
    createdAt: ago(3),
    readAt: ago(2),
  },
  {
    id: 'mock-notice-soon',
    kind: 'appointment_soon',
    orderId: null,
    refId: '00000000-0000-4000-8000-000000009007',
    title: '15:00 Montaj · Örnek Mehmet Kaya',
    body: '0555 000 00 02\nÖrnek Cad. 5',
    createdAt: ago(3.5),
    readAt: ago(2),
  },
  {
    id: 'mock-notice-2',
    kind: 'subscription_expiring',
    orderId: null,
    refId: null,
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

/** Açılan talebin cevap bildirimleri okundu olur (`support_mark_seen`). */
export function mockMarkSupportSeen(requestId: string): void {
  const at = new Date().toISOString()
  items = items.map((item) =>
    item.readAt === null && item.kind === 'support_reply' && item.refId === requestId
      ? { ...item, readAt: at }
      : item,
  )
}

/** Yönetici cevabı: sunucudaki tetik gibi okunmamış `support_reply` bildirimi ekler. */
export function mockAddSupportReplyNotice(requestId: string, subject: string): void {
  items = [
    {
      id: `mock-notice-reply-${requestId}-${Date.now()}`,
      kind: 'support_reply',
      orderId: null,
      refId: requestId,
      title: 'Destek talebiniz cevaplandı',
      body: subject,
      createdAt: new Date().toISOString(),
      readAt: null,
    },
    ...items,
  ]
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
