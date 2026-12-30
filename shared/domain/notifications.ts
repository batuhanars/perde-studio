/**
 * Bildirim merkezi (Web Bildirim N1, Tablet N3): `notifications_list` yanıtının tipi ve ayrıştırıcısı; panel ve tablet
 * ortak kullanır. Metinleri sunucu üretir.
 */
export type NotificationKind =
  | 'delivery_due'
  | 'items_missing'
  | 'subscription_expiring'
  | 'subscription_expired'
  | 'support_reply'
  | 'announcement'
  | 'agenda_today'
  | 'appointment_soon'
  | 'delivery_overdue'
  | 'installation_due';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  /** Yalnız sipariş bildirimlerinde dolu. */
  orderId: string | null;
  /** `support_reply`: talep kimliği; `announcement`: duyuru kimliği; `appointment_soon`: takvim kaydı; montaj gününün ertesi gün satırında iş kimliği; diğerlerinde `null`. */
  refId: string | null;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationList {
  /** Bütün okunmamışlar (liste en yeni 50 ile sınırlı). */
  unreadCount: number;
  items: AppNotification[];
}

type Row = Record<string, unknown>;

const str = (value: unknown): string => String(value ?? '');
const strOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

/** `{ unread_count, items }` → `NotificationList`. */
export function parseNotificationList(data: unknown): NotificationList {
  const root = (data ?? {}) as Row;
  const items = Array.isArray(root.items) ? (root.items as Row[]) : [];
  return {
    // Sunucu sayısıdır (kullanıcı girdisi değil).
    unreadCount: Number(root.unread_count ?? 0),
    items: items.map((item) => ({
      id: str(item.id),
      kind: str(item.kind) as NotificationKind,
      orderId: strOrNull(item.order_id),
      refId: strOrNull(item.ref_id),
      title: str(item.title),
      body: str(item.body),
      createdAt: str(item.created_at),
      readAt: strOrNull(item.read_at),
    })),
  };
}
