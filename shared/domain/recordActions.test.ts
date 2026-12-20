import type { Customer } from './customer';
import { newOrder, type Order } from './order';
import {
  archiveCustomerMessage,
  archiveCustomerPlan,
  archiveOrderMessage,
  archiveOrderPlan,
  unarchiveCustomerPlan,
  unarchiveOrderPlan,
} from './recordActions';

const AT = '2026-12-20T10:00:00.000Z';
const EARLIER = '2026-12-01T10:00:00.000Z';

const customer: Customer = { id: 'c1', name: 'Ayşe', phone: '555', address: 'x', createdAt: EARLIER, archivedAt: null };
const order = (id: string, customerId: string, archivedAt: string | null = null): Order => ({
  ...newOrder({ id, customerId, number: 1, orderDate: EARLIER }),
  archivedAt,
});

describe('archiveCustomerPlan', () => {
  it('müşteriyi ve aktif siparişlerini aynı damgayla arşivler; önceden arşivlinin damgası korunur', () => {
    const orders = [order('o1', 'c1'), order('o2', 'c1', EARLIER), order('o3', 'c2')];
    const plan = archiveCustomerPlan(customer, orders, AT);
    expect(plan.customers.map((c) => c.after.archivedAt)).toEqual([AT]);
    expect(plan.orders.map((c) => c.after.id)).toEqual(['o1']);
    expect(plan.orders[0].after.archivedAt).toBe(AT);
  });
  it('arşivli müşterinin damgası değişmez', () => {
    expect(archiveCustomerPlan({ ...customer, archivedAt: EARLIER }, [], AT).customers).toEqual([]);
  });
});

describe('archiveOrderPlan', () => {
  it('aktif siparişi arşivler, arşivlide boş plan', () => {
    expect(archiveOrderPlan(order('o1', 'c1'), AT).orders[0].after.archivedAt).toBe(AT);
    expect(archiveOrderPlan(order('o1', 'c1', EARLIER), AT).orders).toEqual([]);
  });
});

describe('unarchiveCustomerPlan', () => {
  it('yalnız müşterinin damgasını taşıyan siparişler çıkar', () => {
    const archived = { ...customer, archivedAt: AT };
    const orders = [order('o1', 'c1', AT), order('o2', 'c1', EARLIER), order('o3', 'c2', AT)];
    const plan = unarchiveCustomerPlan(archived, orders);
    expect(plan.customers[0].after.archivedAt).toBeNull();
    expect(plan.orders.map((c) => c.after.id)).toEqual(['o1']);
  });
  it('aktif müşteri için boş plan', () => {
    expect(unarchiveCustomerPlan(customer, [order('o1', 'c1', AT)])).toEqual({ customers: [], orders: [] });
  });
});

describe('unarchiveOrderPlan', () => {
  it('sipariş çıkınca arşivli müşteri de çıkar, aktif müşteriye dokunulmaz', () => {
    const archivedCustomer = { ...customer, archivedAt: AT };
    expect(unarchiveOrderPlan(order('o1', 'c1', AT), archivedCustomer).customers).toHaveLength(1);
    expect(unarchiveOrderPlan(order('o1', 'c1', AT), customer).customers).toEqual([]);
  });
  it('aktif sipariş için boş plan', () => {
    expect(unarchiveOrderPlan(order('o1', 'c1'), { ...customer, archivedAt: AT })).toEqual({ customers: [], orders: [] });
  });
});

describe('arşiv metinleri (tablet ile aynı)', () => {
  it('müşteri ve sipariş gövdesi', () => {
    expect(archiveCustomerMessage('Ayşe', 0)).toBe('Ayşe arşivlenir. Listeden kalkar, kaydı durur.');
    expect(archiveCustomerMessage('Ayşe', 2)).toBe('Ayşe ve 2 siparişi arşivlenir. Listeden kalkar, kaydı durur.');
    expect(archiveOrderMessage(143)).toBe('Sipariş #143 arşivlenir. Listeden kalkar, kaydı durur.');
  });
});
