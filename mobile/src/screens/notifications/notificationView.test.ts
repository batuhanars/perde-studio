import type { AppNotification } from '@shared/domain/notifications';
import { badgeText, bellLabel, calendarNoticeHref, isMessageNotice, listState, shownOnTablet, unreadCount } from './notificationView';

const note = (id: string, readAt: string | null): AppNotification => ({
  id,
  kind: 'items_missing',
  orderId: 'o1',
  refId: null,
  title: id,
  body: '',
  createdAt: '2026-12-23T06:00:00Z',
  readAt,
});

it('sayı gösterilen satırlardan; 9 üstü "9+"; erişilebilirlik etiketi sayıyı söyler', () => {
  expect(unreadCount([note('a', null), note('b', '2026-12-23T07:00:00Z')])).toBe(1);
  expect(badgeText(9)).toBe('9');
  expect(badgeText(10)).toBe('9+');
  expect(bellLabel(0)).toBe('Bildirimler');
  expect(bellLabel(12)).toBe('Bildirimler, 12 okunmamış');
});

it('destek cevabı ve duyuru gösterilir ama bir yere götürmez; abonelik bildirimi gösterilmez', () => {
  const reply: AppNotification = { ...note('r', null), kind: 'support_reply', orderId: null, refId: 't1' };
  const announcement: AppNotification = { ...note('d', null), kind: 'announcement', orderId: null, refId: 'd1' };
  const subscription: AppNotification = { ...note('s', null), kind: 'subscription_expiring', orderId: null };
  expect([note('a', null), reply, announcement, subscription].filter(shownOnTablet).map((item) => item.id)).toEqual(['a', 'r', 'd']);
  expect([note('a', null), reply, announcement].map(isMessageNotice)).toEqual([false, true, true]);
});

it('takvim hatırlatmaları gösterilir ama bir yere götürmez; gecikme bildirimi işe götürür', () => {
  const agenda: AppNotification = { ...note('g', null), kind: 'agenda_today', orderId: null };
  const soon: AppNotification = { ...note('y', null), kind: 'appointment_soon', orderId: null, refId: 'e1' };
  const overdue: AppNotification = { ...note('o', null), kind: 'delivery_overdue' };
  expect([agenda, soon, overdue].every(shownOnTablet)).toBe(true);
  expect([agenda, soon, overdue].map(isMessageNotice)).toEqual([true, true, false]);
});

it('liste durumu: eldeki liste varken hata listeyi gizlemez', () => {
  expect(listState({ count: 0, loaded: false, error: null })).toEqual({ kind: 'loading' });
  expect(listState({ count: 0, loaded: false, error: 'network' })).toEqual({ kind: 'error', text: 'İnternet bağlantısı yok.' });
  expect(listState({ count: 0, loaded: false, error: 'unknown' })).toEqual({ kind: 'error', text: 'Bildirimler alınamadı.' });
  expect(listState({ count: 0, loaded: true, error: 'network' })).toEqual({ kind: 'empty' });
  expect(listState({ count: 2, loaded: true, error: 'unknown' })).toEqual({ kind: 'list' });
});

it('randevu hatırlatması tablette takvimde kaydı, günün özeti günü açar; iş bildirimi açmaz', () => {
  const soon: AppNotification = { ...note('y', null), kind: 'appointment_soon', orderId: null, refId: 'e1', createdAt: '2026-12-29T06:00:00Z' };
  expect(calendarNoticeHref(soon)).toBe('/calendar?day=2026-12-29&entry=e1');
  expect(calendarNoticeHref({ ...soon, kind: 'agenda_today', refId: null })).toBe('/calendar?day=2026-12-29');
  expect(calendarNoticeHref(note('a', null))).toBeNull();
});

it('montaj hatırlatması takvime değil işe götürür', () => {
  const soon: AppNotification = { ...note('m', null), kind: 'appointment_soon' };
  expect(isMessageNotice(soon)).toBe(false);
  expect(calendarNoticeHref(soon)).toBeNull();
});
