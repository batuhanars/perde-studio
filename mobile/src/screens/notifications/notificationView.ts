import type { AppNotification } from '@shared/domain/notifications';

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
  orderMissing: 'Bu iş bu tablette bulunamadı.',
} as const;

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
