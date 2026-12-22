import {
  CUSTOMER_STATUS_FILTERS, customerStatusSummaries, matchesCustomerStatus, moreOpenLabel,
  type CustomerOrderForStatus,
} from './customerStatus';
import { cancelledOrder, isOrderOpen, orderBadge, uncancelledOrder, type Order } from './order';

function o(id: string, customerId: string, number: number, extra: Partial<CustomerOrderForStatus> = {}): CustomerOrderForStatus {
  return { id, customerId, number, status: 'measuring', orderDate: '2026-12-10T10:00:00.000Z', lockedAt: null, cancelledAt: null, rooms: [], ...extra };
}

describe('orderBadge önceliği ve açık/iptal', () => {
  it('İptal, kilit ve eksikten önce gelir', () => {
    expect(orderBadge(o('a', 'c', 1, { lockedAt: 'x', cancelledAt: 'y' }))).toEqual({ label: 'İptal', tone: 'cancelled' });
    expect(orderBadge(o('a', 'c', 1, { lockedAt: 'x' })).label).toBe('Tamamlandı');
  });
  it('isOrderOpen: kilitsiz ve iptalsiz', () => {
    expect(isOrderOpen(o('a', 'c', 1))).toBe(true);
    expect(isOrderOpen(o('a', 'c', 1, { lockedAt: 'x' }))).toBe(false);
    expect(isOrderOpen(o('a', 'c', 1, { cancelledAt: 'y' }))).toBe(false);
  });
  it('geri alma: kilitliyse kilit kalır, değilse measuring', () => {
    const base = { ...o('a', 'c', 1), status: 'draft' } as unknown as Order;
    expect(uncancelledOrder(cancelledOrder(base, 't')).status).toBe('measuring');
    const locked = { ...base, lockedAt: 'x' } as Order;
    expect(uncancelledOrder(cancelledOrder(locked, 't')).lockedAt).toBe('x');
  });
});

describe('customerStatusSummaries', () => {
  const orders = [
    o('1', 'c1', 1, { lockedAt: 'x' }),
    o('2', 'c1', 2),
    o('3', 'c1', 3, { cancelledAt: 'y' }),
    o('4', 'c2', 1, { cancelledAt: 'y' }),
  ];
  const map = customerStatusSummaries(orders);

  it('son sipariş = en yeni; rozet onun; +N açık son hariç', () => {
    const c1 = map.get('c1')!;
    expect(c1.last.id).toBe('3');
    expect(c1.badge.label).toBe('İptal');
    expect(c1.openCount).toBe(1);
    expect(c1.openOthers).toBe(1);
    expect(moreOpenLabel(c1)).toBe('+1 açık');
    expect(moreOpenLabel(map.get('c2')!)).toBeNull();
    expect(map.has('c3')).toBe(false);
  });

  it('çipler', () => {
    const c1 = map.get('c1')!;
    const c2 = map.get('c2')!;
    expect(CUSTOMER_STATUS_FILTERS.map((f) => f.label)).toEqual(['Tümü', 'Açık', 'Tamamlandı', 'İptal']);
    expect(matchesCustomerStatus(c1, 'open')).toBe(true);
    expect(matchesCustomerStatus(c2, 'open')).toBe(false);
    expect(matchesCustomerStatus(c1, 'completed')).toBe(false);
    expect(matchesCustomerStatus(c1, 'cancelled')).toBe(true);
    expect(matchesCustomerStatus(c2, 'cancelled')).toBe(true);
    expect(matchesCustomerStatus(undefined, 'all')).toBe(true);
  });
});
