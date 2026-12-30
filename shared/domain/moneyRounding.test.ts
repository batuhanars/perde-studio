import { receivables, receivedPayments } from './accounting';
import type { Order, OrderPayment } from './order';
import { orderMoney } from './orderSummary';
import { roundMoney } from './pricing';
import { buildReport } from './report';

const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const TODAY = '2026-12-22';

/** Tek aksesuar kalemli tamamlanmış iş: Genel Toplam = `price`. */
function order(number: number, price: number, deposit: number | null = null, paid: number[] = []): Order {
  return {
    id: `o${number}`,
    customerId: `c${number}`,
    number,
    status: 'measuring',
    orderDate: '2026-12-05T12:00:00',
    deliveryDate: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    deposit,
    depositMethod: 'cash',
    payments: paid.map((amount, index): OrderPayment => ({ id: `p${index}`, paidOn: '2026-12-10', amount, method: 'cash' })),
    lockedAt: '2026-12-06T09:00:00.000Z',
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: '2026-12-06T09:00:00.000Z', completionKind: 'installed', onHoldAt: null, onHoldNote: null, depositOn: null,
    items: [{ id: `i${number}`, name: 'Halka', quantity: 1, unit: 'adet', unitPrice: price, supplyStatus: 'in_shop' }],
    rooms: [],
  } as unknown as Order;
}

const build = (orders: Order[]) => buildReport({ orders, range: DECEMBER, today: TODAY });

describe('kuruş yuvarlama', () => {
  it('roundMoney: mutlak değere yuvarlar, -0 dönmez', () => {
    expect(roundMoney(1.005000001)).toBe(1.01);
    expect(roundMoney(-0.125)).toBe(-0.13);
    expect(roundMoney(0.125)).toBe(0.13);
    expect(Object.is(roundMoney(-0.001), 0)).toBe(true);
    expect(Object.is(roundMoney(-2.7e-17), 0)).toBe(true);
  });

  it('tam ödenmiş iş: 100,8 − 100,1 − 0,7 → Kalan 0, alacakta yok', () => {
    const job = order(1, 100.8, 100.1, [0.7]);
    expect(orderMoney(job).remaining).toBe(0);
    expect(receivables([job], [], TODAY)).toMatchObject({ total: 0, orderCount: 0, customers: [] });
    expect(build([job]).pending).toEqual({ total: 0, orderCount: 0 });
  });

  it('Genel Toplam kuruşa yuvarlanır: 100,454 toplam, 100,45 ödeme → 0', () => {
    const money = orderMoney(order(1, 100.454, null, [100.45]));
    expect(money.grandTotal).toBe(100.45);
    expect(money.remaining).toBe(0);
  });

  it('liste toplamı ve anlaşılan yuvarlanmaz; fazla ödenmiş iş negatif kalır', () => {
    const money = orderMoney(order(1, 100.454, 150));
    expect(money.accessories).toBe(100.454);
    expect(money.remaining).toBe(-49.55);
  });

  it('toplamlarda kayan nokta artığı yok', () => {
    const orders = [order(1, 100.1, null, [0.1]), order(2, 200.2, null, [0.2]), order(3, 0.4, 0.1)];
    const report = build(orders);
    expect(report.revenue.total).toBe(300.7);
    expect(report.received).toEqual({ total: 0.4, completed: 0.4, advance: 0, byMethod: [{ key: 'cash', label: 'Nakit', amount: 0.4 }] });
    expect(report.pending.total).toBe(300.3);
    const open = receivables(orders, [], TODAY);
    expect(open.total).toBe(300.3);
    expect(open.buckets[0].total).toBe(300.3);
    const split = receivables([order(1, 0.1), { ...order(2, 0.2), customerId: 'c1' }], [], TODAY);
    expect(split.customers[0].total).toBe(0.3);
    expect(receivedPayments([order(4, 500, 100.454)], [], DECEMBER)[0].amount).toBe(100.45);
  });
});
