import {
  CUSTOMER_STATUS_FILTERS, customerStatusSummaries, groupCustomers, groupJobs, isUnfilteredCustomerList, matchesCustomerStatus, moreOpenLabel,
  type CustomerOrderForStatus,
} from './customerStatus';
import { cancelledOrder, isOrderOpen, orderBadge, uncancelledOrder, type Order } from './order';

function o(id: string, customerId: string, number: number, extra: Partial<CustomerOrderForStatus> = {}): CustomerOrderForStatus {
  return { id, customerId, number, status: 'measuring', orderDate: '2026-12-10T10:00:00.000Z', lockedAt: null, cancelledAt: null, completedAt: null, onHoldAt: null, rooms: [], ...extra };
}

describe('orderBadge önceliği ve açık/iptal', () => {
  it('İptal, kilit ve eksikten önce gelir', () => {
    expect(orderBadge(o('a', 'c', 1, { lockedAt: 'x', cancelledAt: 'y' }))).toEqual({ label: 'İptal', tone: 'cancelled' });
    expect(orderBadge(o('a', 'c', 1, { lockedAt: 'x' })).label).toBe('Onaylandı');
    expect(orderBadge(o('a', 'c', 1, { lockedAt: 'x', completedAt: 'x' })).label).toBe('Tamamlandı');
  });
  it('isOrderOpen: tamamlanmamış ve iptalsiz (onaylanmış da açık)', () => {
    expect(isOrderOpen(o('a', 'c', 1))).toBe(true);
    expect(isOrderOpen(o('a', 'c', 1, { lockedAt: 'x' }))).toBe(true);
    expect(isOrderOpen(o('a', 'c', 1, { lockedAt: 'x', completedAt: 'x' }))).toBe(false);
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
    o('1', 'c1', 1, { lockedAt: 'x', completedAt: 'x' }),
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
    expect(CUSTOMER_STATUS_FILTERS.map((f) => f.label)).toEqual(['Tümü', 'Açık', 'Beklemede', 'Tamamlandı', 'İptal']);
    expect(matchesCustomerStatus(c1, 'open')).toBe(true);
    expect(matchesCustomerStatus(c2, 'open')).toBe(false);
    expect(matchesCustomerStatus(c1, 'completed')).toBe(false);
    expect(matchesCustomerStatus(c1, 'cancelled')).toBe(true);
    expect(matchesCustomerStatus(c2, 'cancelled')).toBe(true);
    expect(matchesCustomerStatus(undefined, 'all')).toBe(true);
  });
});

describe('groupCustomers (Müşteri Gruplama §1)', () => {
  const customers = ['yeni', 'iptal', 'karisik', 'bitti', 'acik', 'bitti2'].map((id) => ({ id }));
  const summaries = customerStatusSummaries([
    o('1', 'iptal', 1, { lockedAt: 'x', completedAt: 'x' }),
    o('2', 'iptal', 2, { cancelledAt: 'y' }),
    o('3', 'karisik', 1), // eski iş açık
    o('4', 'karisik', 2, { lockedAt: 'x', completedAt: 'x' }), // yeni iş tamamlanmış
    o('5', 'bitti', 1, { cancelledAt: 'y' }),
    o('6', 'bitti', 2, { lockedAt: 'x', completedAt: 'x' }),
    o('7', 'acik', 1),
    o('8', 'bitti2', 1, { lockedAt: 'x', completedAt: 'x' }),
  ]);
  const ids = (list: readonly { key: string; customers: { id: string }[] }[]) =>
    list.map((group) => [group.key, group.customers.map((c) => c.id)]);

  it('dört grup sırayla; her müşteri tek grupta, grup içi sıra listeninki', () => {
    const groups = groupCustomers(customers, summaries);
    expect(groups.map((g) => g.label)).toEqual(['Devam eden', 'Tamamlandı', 'İptal', 'Yeni müşteri']);
    expect(ids(groups)).toEqual([
      ['active', ['karisik', 'acik']],
      ['completed', ['bitti', 'bitti2']],
      ['cancelled', ['iptal']],
      ['new', ['yeni']], // özette olmayan: arşivlenmemiş işi yok
    ]);
  });

  it('boş grup dönmez', () => {
    expect(ids(groupCustomers([{ id: 'acik' }], summaries))).toEqual([['active', ['acik']]]);
    expect(groupCustomers([], summaries)).toEqual([]);
    expect(groupCustomers([{ id: 'issiz' }], summaries, true)[0].label).toBe('İş açılmamış');
  });

  it('işler: her iş tek grupta, sıra korunur, boş grup yok', () => {
    const jobs = [
      { order: o('a', 'c', 4, { lockedAt: 'x', completedAt: 'x' }) },
      { order: o('b', 'c', 3) },
      { order: o('c', 'c', 2, { lockedAt: 'x', completedAt: 'x', cancelledAt: 'y' }) },
      { order: o('d', 'c', 1) },
    ];
    const shape = groupJobs(jobs).map((g) => [g.label, g.jobs.map((j) => j.order.id)]);
    expect(shape).toEqual([['Devam eden', ['b', 'd']], ['Tamamlandı', ['a']], ['İptal', ['c']]]);
    expect(groupJobs(jobs.slice(1, 2)).map((g) => g.key)).toEqual(['active']);
    expect(groupJobs([])).toEqual([]);
  });

  it('gruplama yalnız hiçbir süzgeç yokken', () => {
    const none = { query: '  ', range: null, filter: 'all', status: 'all' } as const;
    expect(isUnfilteredCustomerList(none)).toBe(true);
    expect(isUnfilteredCustomerList({ ...none, query: 'a' })).toBe(false);
    expect(isUnfilteredCustomerList({ ...none, range: { from: '2026-12-01', to: '2026-12-02' } })).toBe(false);
    expect(isUnfilteredCustomerList({ ...none, filter: 'thisMonth' })).toBe(false);
    expect(isUnfilteredCustomerList({ ...none, status: 'open' })).toBe(false);
  });
});
