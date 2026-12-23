import type { AppNotification } from '@shared/domain/notifications';
import { badgeText, bellLabel, listState, unreadCount } from './notificationView';

const note = (id: string, readAt: string | null): AppNotification => ({
  id,
  kind: 'items_missing',
  orderId: 'o1',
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

it('liste durumu: eldeki liste varken hata listeyi gizlemez', () => {
  expect(listState({ count: 0, loaded: false, error: null })).toEqual({ kind: 'loading' });
  expect(listState({ count: 0, loaded: false, error: 'network' })).toEqual({ kind: 'error', text: 'İnternet bağlantısı yok.' });
  expect(listState({ count: 0, loaded: false, error: 'unknown' })).toEqual({ kind: 'error', text: 'Bildirimler alınamadı.' });
  expect(listState({ count: 0, loaded: true, error: 'network' })).toEqual({ kind: 'empty' });
  expect(listState({ count: 2, loaded: true, error: 'unknown' })).toEqual({ kind: 'list' });
});
