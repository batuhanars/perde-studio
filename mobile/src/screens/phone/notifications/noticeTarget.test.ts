import type { AppNotification } from '@shared/domain/notifications';
import { noticeTarget } from './noticeTarget';

const note = (patch: Partial<AppNotification>): AppNotification => ({
  id: 'n',
  kind: 'delivery_due',
  orderId: 'o1',
  refId: null,
  title: 't',
  body: '',
  createdAt: '2026-12-29T06:00:00Z',
  readAt: null,
  ...patch,
});

const orders = [{ id: 'o1', archivedAt: null }];
const TODAY = '2026-12-29';

it('iş bildirimi iş sayfasını açar; iş bu cihazda yoksa bulunamadı', () => {
  expect(noticeTarget(note({}), orders, TODAY)).toEqual({ kind: 'order', href: '/orders/o1/summary' });
  expect(noticeTarget(note({ orderId: 'yok' }), orders, TODAY)).toEqual({ kind: 'missing' });
});

it('destek cevabı ve duyuru bir yere götürmez', () => {
  for (const kind of ['support_reply', 'announcement'] as const) {
    expect(noticeTarget(note({ kind, orderId: null, refId: 'x' }), orders, TODAY)).toEqual({ kind: 'none' });
  }
});

it('bugünün randevu hatırlatması Bugün’ü açar; eskisi açmaz', () => {
  expect(noticeTarget(note({ kind: 'appointment_soon', orderId: null, refId: 'e1' }), orders, TODAY)).toEqual({ kind: 'today', href: '/today?entry=e1' });
  expect(noticeTarget(note({ kind: 'agenda_today', orderId: null }), orders, TODAY)).toEqual({ kind: 'today', href: '/today' });
  expect(noticeTarget(note({ kind: 'agenda_today', orderId: null, createdAt: '2026-12-28T06:00:00Z' }), orders, TODAY)).toEqual({ kind: 'none' });
});

it('montaj hatırlatması günü ne olursa olsun işi açar', () => {
  const soon = note({ kind: 'appointment_soon', createdAt: '2026-12-28T06:00:00Z' });
  expect(noticeTarget(soon, orders, TODAY)).toEqual({ kind: 'order', href: '/orders/o1/summary' });
});
