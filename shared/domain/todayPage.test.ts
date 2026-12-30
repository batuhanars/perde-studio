import { topReceivables, type Receivables } from './accounting';
import { customerOpenOrders } from './archiveSearch';
import { calendarEntrySubject, CALENDAR_ENTRY_KIND_LABELS, type CalendarEntry } from './calendarEntry';
import type { Order } from './order';
import { compactAmount } from './pricing';

const entry = (patch: Partial<CalendarEntry>): CalendarEntry => ({
  id: 'e1',
  kind: 'measure',
  day: '2026-12-29',
  time: null,
  customerId: null,
  brandId: null,
  title: null,
  note: null,
  doneAt: null,
  ...patch,
});

it('randevu başlığı: müşteri adı, yoksa marka ve başlık, o da yoksa çizgi', () => {
  expect(calendarEntrySubject(entry({ title: 'x' }), 'Ayşe', 'Marka')).toBe('Ayşe');
  expect(calendarEntrySubject(entry({ kind: 'arrival', title: 'Kumaş' }), undefined, 'Marka')).toBe('Marka, Kumaş');
  expect(calendarEntrySubject(entry({ kind: 'other' }), undefined, undefined)).toBe('—');
  expect(CALENDAR_ENTRY_KIND_LABELS.arrival).toBe('Ürün gelecek');
});

it('en büyük alacaklar iş bazında, eşitse iş numarasıyla', () => {
  const job = (orderId: string, number: number, remaining: number) => ({ orderId, number, remaining }) as never;
  const data = {
    customers: [
      { customerName: 'A', jobs: [job('1', 1, 100), job('2', 2, 500)] },
      { customerName: 'B', jobs: [job('3', 3, 500), job('4', 4, 50)] },
    ],
  } as unknown as Receivables;
  expect(topReceivables(data, 3).map((row) => [row.orderId, row.customerName])).toEqual([
    ['2', 'A'],
    ['3', 'B'],
    ['1', 'A'],
  ]);
});

it('müşterinin açık işleri yeniden eskiye; tamamlanan, iptal ve arşivli girmez', () => {
  const order = (id: string, number: number, patch: Partial<Order> = {}) =>
    ({ id, number, customerId: 'c1', orderDate: '2026-12-01T00:00:00.000Z', lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, archivedAt: null, ...patch }) as Order;
  const orders = [
    order('a', 1),
    order('b', 2),
    order('c', 3, { lockedAt: '2026-12-02T00:00:00.000Z', completedAt: '2026-12-02T00:00:00.000Z' }),
    order('d', 4, { customerId: 'c2' }),
    order('e', 5, { archivedAt: '2026-12-02T00:00:00.000Z' }),
  ];
  expect(customerOpenOrders(orders, 'c1').map((row) => row.id)).toEqual(['b', 'a']);
});

it('sütun üstündeki kısa tutar: bin ve üstü B ile', () => {
  expect(compactAmount(0)).toBe('0');
  expect(compactAmount(950.4)).toBe('950');
  expect(compactAmount(5300)).toBe('5,3 B');
  expect(compactAmount(12000)).toBe('12 B');
  expect(compactAmount(1234567)).toBe('1.234,6 B');
});
