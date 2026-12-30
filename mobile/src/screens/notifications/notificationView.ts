import { istanbulDayKey } from '@shared/domain/accountAccess';
import type { AppNotification } from '@shared/domain/notifications';
import { deviceText } from '../../lib/deviceLayout';

/** Bildirim zili ve listesinin saf görünüm kararları (metinler panelle aynı). */

export const NOTIFICATION_TEXT = {
  title: 'Bildirimler',
  markAll: 'Tümünü okundu yap',
  empty: 'Henüz bildirim yok.',
  loading: 'Yükleniyor…',
  error: 'Bildirimler alınamadı.',
  offline: 'İnternet bağlantısı yok.',
  retry: 'Tekrar dene',
  unread: 'Okunmadı',
  orderMissing: deviceText('Bu iş bu tablette bulunamadı.', 'Bu iş bu cihazda bulunamadı.'),
} as const;

/** Metni bildirimin kendisi olan türler: dokunmak yalnız okundu yapar, hiçbir yere götürmez. */
const MESSAGE_KINDS: readonly AppNotification['kind'][] = ['support_reply', 'announcement', 'agenda_today', 'appointment_soon'];

export function isMessageNotice(item: AppNotification): boolean {
  // Montaj hatırlatmasının işi vardır (TM1): iş bildirimi gibi açılır.
  return MESSAGE_KINDS.includes(item.kind) && item.orderId === null;
}

/** Takvim hatırlatmasının tablette açtığı yer (kaydın günü bildirimin günüdür); başka türde `null`. */
export function calendarNoticeHref(item: AppNotification): string | null {
  if (item.kind !== 'appointment_soon' && item.kind !== 'agenda_today') return null;
  if (item.orderId !== null) return null;
  const day = istanbulDayKey(Date.parse(item.createdAt));
  const entry = item.kind === 'appointment_soon' && item.refId !== null ? `&entry=${item.refId}` : '';
  return `/calendar?day=${day}${entry}`;
}

/** Tablette gösterilenler: iş bildirimleri, takvim hatırlatmaları ve mesajlar. Abonelik bildirimi gösterilmez (uygulamada ödeme yönlendirmesi yok). */
export function shownOnTablet(item: AppNotification): boolean {
  return item.orderId !== null || isMessageNotice(item);
}

export function unreadCount(items: readonly AppNotification[]): number {
  return items.filter((item) => item.readAt === null).length;
}

export function badgeText(count: number): string {
  return count > 9 ? '9+' : String(count);
}

export function bellLabel(count: number): string {
  return count > 0 ? `${NOTIFICATION_TEXT.title}, ${count} okunmamış` : NOTIFICATION_TEXT.title;
}

export type ListState = { kind: 'loading' } | { kind: 'error'; text: string } | { kind: 'empty' } | { kind: 'list' };

export function listState({ count, loaded, error }: { count: number; loaded: boolean; error: 'network' | 'unknown' | null }): ListState {
  if (count > 0) return { kind: 'list' };
  if (loaded) return { kind: 'empty' };
  if (error === null) return { kind: 'loading' };
  return { kind: 'error', text: error === 'network' ? NOTIFICATION_TEXT.offline : NOTIFICATION_TEXT.error };
}
