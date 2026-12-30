/** Beklemede ve ön ödeme (BO1): contracts/BEKLEMEDE_VE_ON_ODEME_CONTRACT.md. */
import { receivedPayments, upcomingDeliveries } from './accounting';
import { customerStatusSummaries, matchesCustomerStatus, matchesOrderStatus } from './customerStatus';
import { deliveryCalendar } from './deliveryCalendar';
import { deliveryDaysLeft } from './jobPage';
import {
  cancelledOrder, completedOrder, heldOrder, holdNoteSet, isOrderOnHold, isOrderOpen, lockedOrder, newOrder, normalizeHoldNote,
  orderBadge, resumedOrder, type Order,
} from './order';
import { withDeposit } from './orderMoney';
import { balanceCell, balanceView, orderMoney, orderMoneyRows } from './orderSummary';
import { buildReport, collectionsInRange, jobBalance, ongoingJobs } from './report';

const AT = '2026-12-10T09:00:00.000Z';
const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };

const base = (patch: Partial<Order> = {}): Order => ({ ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: AT }), status: 'measuring', ...patch });
const withItem = (price: number, patch: Partial<Order> = {}): Order =>
  base({ items: [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet', unitPrice: price, supplyStatus: 'not_ordered', supplyOrderedAt: null }], ...patch });

describe('beklemede', () => {
  it('alınır, not kırpılır ve 200 karakterle sınırlanır, devam edince ikisi de boşalır', () => {
    const held = heldOrder(base(), AT, '  Müşteri gelecek  ');
    expect(held).toMatchObject({ onHoldAt: AT, onHoldNote: 'Müşteri gelecek' });
    expect(isOrderOnHold(held)).toBe(true);
    expect(isOrderOpen(held)).toBe(true);
    expect(normalizeHoldNote('   ')).toBeNull();
    expect(Array.from(normalizeHoldNote('ş'.repeat(250)) as string)).toHaveLength(200);
    expect(holdNoteSet(held, '')).toMatchObject({ onHoldAt: AT, onHoldNote: null });
    expect(resumedOrder(held)).toMatchObject({ onHoldAt: null, onHoldNote: null });
    expect(holdNoteSet(base(), 'x').onHoldNote).toBeNull();
  });

  it('onaylı, tamamlanmış ve iptal işte alınmaz; onay ve iptal bekletmeyi temizler', () => {
    for (const order of [base({ lockedAt: AT }), base({ cancelledAt: AT }), base({ lockedAt: AT, completedAt: AT, completionKind: 'delivered' })]) {
      expect(heldOrder(order, AT, null)).toBe(order);
    }
    const held = heldOrder(base(), AT, 'n');
    for (const next of [lockedOrder(held, AT), completedOrder(held, AT, 'installed'), cancelledOrder(held, AT)]) {
      expect(next).toMatchObject({ onHoldAt: null, onHoldNote: null });
    }
  });

  it('rozet önceliği: iptal, tamamlandı, onaylandı, beklemede, taslak', () => {
    const held = { onHoldAt: AT };
    expect(orderBadge(base(held))).toEqual({ label: 'Beklemede', tone: 'onHold' });
    expect(orderBadge(base({ ...held, status: 'draft' })).label).toBe('Beklemede');
    expect(orderBadge(base({ ...held, lockedAt: AT })).label).toBe('Onaylandı');
    expect(orderBadge(base({ ...held, cancelledAt: AT })).label).toBe('İptal');
  });

  it('süzgeç ve rapor: kendi seçeneği, açık sayılmaya devam eder', () => {
    const held = base({ onHoldAt: AT });
    const summary = customerStatusSummaries([held]).get('c1');
    expect(matchesCustomerStatus(summary, 'on_hold')).toBe(true);
    expect(matchesCustomerStatus(summary, 'open')).toBe(true);
    expect(matchesOrderStatus(base(), 'on_hold')).toBe(false);
    expect(buildReport({ orders: [held], range: DECEMBER, today: '2026-12-10' }).open).toMatchObject({ total: 1, onHold: 1, measuring: 0 });
  });

  it('teslim hatırlatmalarında yer almaz, teslim tarihi silinmez', () => {
    const held = base({ onHoldAt: AT, deliveryDate: '2026-12-12' });
    const customers = [{ id: 'c1', name: 'A', phone: null }];
    expect(upcomingDeliveries([held], customers as never, '2026-12-10', 7)).toEqual([]);
    expect(deliveryCalendar([held], customers, '2026-12-10')).toMatchObject({ byDay: {}, undated: [] });
    expect(deliveryDaysLeft(held, '2026-12-10')).toBeNull();
    expect(resumedOrder(held).deliveryDate).toBe('2026-12-12');
  });
});

describe('kapora günü', () => {
  it('ilk yazımda bugün; tutar ve tür değişince gün değişmez; boş kaporada gün boş', () => {
    const first = withDeposit(base(), 500, 'cash', undefined, '2026-12-20');
    expect(first.depositOn).toBe('2026-12-20');
    expect(withDeposit(first, 700, 'card', undefined, '2026-12-25').depositOn).toBe('2026-12-20');
    expect(withDeposit(first, 500, 'cash', '2026-12-15').depositOn).toBe('2026-12-15');
    expect(withDeposit(first, null).depositOn).toBeNull();
    const legacy = base({ deposit: 100 });
    expect(withDeposit(legacy, 200, null, undefined, '2026-12-25').depositOn).toBeNull();
    expect(withDeposit(first, 500, 'cash', 'bozuk')).toBe(first);
  });

  it('tahsilat kendi gününe yazılır; günü olmayan eski kayıtta iş günü; etiket günü taşır', () => {
    const dated = base({ orderDate: '2026-11-15T09:00:00.000Z', deposit: 100, depositOn: '2026-12-10' });
    const legacy = base({ orderDate: '2026-11-15T09:00:00.000Z', deposit: 100 });
    expect(collectionsInRange(dated, orderMoney(dated), DECEMBER).map((entry) => entry.day)).toEqual(['2026-12-10']);
    expect(collectionsInRange(legacy, orderMoney(legacy), DECEMBER)).toEqual([]);
    const label = (order: Order) => orderMoneyRows(order, orderMoney(order)).find((row) => row.key === 'deposit')?.label;
    expect(label({ ...dated, depositMethod: 'cash' })).toBe('Alınan Kapora · 10.12.2026 · Nakit');
    expect(label(legacy)).toBe('Alınan Kapora');
  });
});

describe('fiyatsız iş ve fazla ödeme', () => {
  it('eksi Kalan yazılmaz; hesap değişmez', () => {
    const unpriced = base({ deposit: 2500, lockedAt: AT });
    expect(orderMoney(unpriced).remaining).toBe(-2500);
    expect(balanceView(orderMoney(unpriced))).toEqual({ kind: 'unpriced', label: '', value: '2.500 TL alındı', note: 'Fiyat henüz girilmedi' });
    expect(balanceCell(orderMoney(unpriced))).toBe('—');
    expect(jobBalance(unpriced)).toEqual({ kind: 'unpriced', amount: 2500 });
    const over = withItem(1000, { deposit: 1500, lockedAt: AT });
    expect(balanceView(orderMoney(over))).toMatchObject({ kind: 'overpaid', label: 'Fazla ödeme', value: '500 TL' });
    expect(balanceCell(orderMoney(over))).toBe('Fazla ödeme 500 TL');
    expect(jobBalance(over)).toEqual({ kind: 'overpaid', amount: 500 });
    expect(balanceView(orderMoney(base())).value).toBe('0 TL');
    expect(ongoingJobs([unpriced, withItem(1000, { id: 'o2', lockedAt: AT })])).toEqual({ total: 1000, orderCount: 2 });
  });
});

describe('raporda ön ödeme', () => {
  it('tamamlanan ve süren işlerin toplamı Alınan Ödemeye eşit; iptal girmez', () => {
    const done = withItem(1000, { id: 'o1', deposit: 300, depositOn: '2026-12-05', lockedAt: AT, completedAt: AT, completionKind: 'delivered' });
    const open = withItem(1000, { id: 'o2', deposit: 200, depositOn: '2026-12-06' });
    const cancelled = withItem(1000, { id: 'o3', deposit: 900, depositOn: '2026-12-06', cancelledAt: AT });
    const orders = [done, open, cancelled];
    expect(buildReport({ orders, range: DECEMBER, today: '2026-12-10' }).received).toMatchObject({ total: 500, completed: 300, advance: 200 });
    expect(receivedPayments(orders, [], DECEMBER).map((row) => row.completed)).toEqual([true, false]);
  });
});
