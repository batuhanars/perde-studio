import { istanbulDayKey } from '@shared/domain/accountAccess';
import type { AppNotification } from '@shared/domain/notifications';
import { reminderTapRoute } from '../../../notifications/reminderTapTarget';
import { TODAY_HREF } from '../phoneTabs';

export type NoticeTarget = { kind: 'none' } | { kind: 'missing' } | { kind: 'today' | 'order'; href: string };

/** Bildirime dokununca gidilecek yer. Randevu hatırlatması yalnız bugünküyse Bugün'ü açar. */
export function noticeTarget(item: AppNotification, orders: readonly { id: string; archivedAt: string | null }[], today: string): NoticeTarget {
  if (item.orderId === null && (item.kind === 'appointment_soon' || item.kind === 'agenda_today')) {
    if (istanbulDayKey(Date.parse(item.createdAt)) !== today) return { kind: 'none' };
    const entry = item.kind === 'appointment_soon' && item.refId !== null ? `?entry=${item.refId}` : '';
    return { kind: 'today', href: `${TODAY_HREF}${entry}` };
  }
  if (item.kind === 'support_reply' || item.kind === 'announcement') return { kind: 'none' };
  const route = reminderTapRoute(orders, { orderId: item.orderId });
  return route === null ? { kind: 'missing' } : { kind: 'order', href: route };
}
