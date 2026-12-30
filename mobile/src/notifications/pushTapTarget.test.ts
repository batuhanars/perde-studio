import { pushDataFrom, pushTapRoute } from './pushTapTarget';

const orders = [
  { id: 'o1', archivedAt: null },
  { id: 'o2', archivedAt: '2026-01-01' },
];
const route = (data: Record<string, unknown>) => pushTapRoute(orders, pushDataFrom(data)!);

it('yerel hatırlatma verisi anlık bildirim sayılmaz', () => {
  expect(pushDataFrom({ orderId: 'o1' })).toBeNull();
  expect(pushDataFrom(null)).toBeNull();
  expect(pushDataFrom(undefined)).toBeNull();
});

it('iş bildirimi iş sayfasını açar; iş cihazda yoksa Bildirimler', () => {
  for (const kind of ['delivery_due', 'items_missing', 'delivery_overdue', 'installation_due']) {
    expect(route({ id: 'n', kind, orderId: 'o1' })).toBe('/orders/o1/summary');
  }
  expect(route({ kind: 'delivery_due', orderId: 'o2' })).toBe('/notifications');
  expect(route({ kind: 'delivery_due', orderId: 'yok' })).toBe('/notifications');
  expect(route({ kind: 'delivery_due', orderId: '' })).toBe('/notifications');
});

it('takvim bildirimi kaydın gününü açar', () => {
  expect(route({ kind: 'appointment_soon', refId: 'e1', refDate: '2026-12-29' })).toBe('/calendar?day=2026-12-29&entry=e1');
  expect(route({ kind: 'agenda_today', refId: '', refDate: '2026-12-29' })).toBe('/calendar?day=2026-12-29');
  expect(route({ kind: 'agenda_today', refDate: 'bozuk' })).toBe('/notifications');
  expect(route({ kind: 'appointment_soon', refId: 'a&day=x', refDate: '2026-12-29' })).toBe('/calendar?day=2026-12-29');
});

it('destek cevabı ve duyuru Bildirimler ekranını açar', () => {
  expect(route({ kind: 'support_reply' })).toBe('/notifications');
  expect(route({ kind: 'announcement' })).toBe('/notifications');
  expect(pushDataFrom({ id: 'n1', kind: 'announcement' })).toMatchObject({ id: 'n1' });
});

it('montaj hatırlatması (işi olan randevu) iş sayfasını açar', () => {
  expect(route({ kind: 'appointment_soon', orderId: 'o1', refId: '', refDate: '2027-01-04' })).toBe('/orders/o1/summary');
});
