import { buildPushPayloadFromRows } from '../sync/pushPayload';
import { orderChangeRows } from '../sync/orderRowsDiff';
import { newOrder, type Order } from './order';
import {
  canEditMoney,
  MONEY_ALLOWED_WHEN_LOCKED,
  withAddedItem,
  withAddedPayment,
  withAllOrdered,
  withDeposit,
  withDiscount,
  withDiscountDivisor,
  withSupplyStatus,
  withUpdatedItem,
  withUpdatedPayment,
  withoutItem,
  withoutPayment,
  type MoneyAction,
} from './orderMoney';
import { createGuneslik, createTul } from './product';
import type { LayerAddon, ProductLayer } from './types';

const base = newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-01T10:00:00.000Z' });
const locked: Order = { ...base, lockedAt: '2026-12-02T10:00:00.000Z' };
const item = { name: 'Korniş', quantity: 2, unit: 'mt' as const, unitPrice: 100 };
const addon: LayerAddon = { id: 'a1', name: 'Motor', unit: 'adet', quantity: 1, unitPrice: null, source: 'manual', supplyStatus: 'not_ordered', supplyOrderedAt: null };

function withRoom(order: Order, layers: ProductLayer[]): Order {
  return {
    ...order,
    rooms: [{ id: 'r', sortIndex: 0, name: 'Salon', windows: [{ id: 'w', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null }] }],
  };
}

describe('kilit kuralı tablosu', () => {
  const expected: Record<MoneyAction, boolean> = {
    discount: false, discountDivisor: false, deposit: true, addPayment: true, updatePayment: true, removePayment: true,
    addItem: false, updateItem: false, removeItem: false, supplyStatus: true,
  };
  it('kilitliyken açık/kapalı işlemler tabletle aynı', () => {
    expect(MONEY_ALLOWED_WHEN_LOCKED).toEqual(expected);
    for (const action of Object.keys(expected) as MoneyAction[]) {
      expect(canEditMoney(base, action)).toBe(true);
      expect(canEditMoney(locked, action)).toBe(expected[action]);
    }
  });
});

describe('iskonto', () => {
  it('bölen yazılınca tutar ve yüzde temizlenir (en fazla biri dolu)', () => {
    const next = withDiscountDivisor({ ...base, discount: 50, discountPercent: 10 }, 1.2);
    expect(next).toMatchObject({ discountDivisor: 1.2, discountPercent: null, discount: null });
  });
  it('1 ve altı yok sayılır, null üçünü de boşaltır, aynı değer no-op', () => {
    expect(withDiscountDivisor(base, 1)).toBe(base);
    expect(withDiscountDivisor(base, 0.5)).toBe(base);
    expect(withDiscountDivisor(base, Number.NaN)).toBe(base);
    expect(withDiscountDivisor(base, null)).toBe(base);
    const set = withDiscountDivisor(base, 1.5);
    expect(withDiscountDivisor(set, 1.5)).toBe(set);
    expect(withDiscountDivisor(set, null)).toMatchObject({ discountDivisor: null, discountPercent: null, discount: null });
  });
  it('kilitliyken iskonto (bölen ve tutar) değişmez', () => {
    expect(withDiscountDivisor(locked, 1.2)).toBe(locked);
    expect(withDiscount(locked, 10)).toBe(locked);
    expect(withDiscount(base, 10).discount).toBe(10);
    expect(withDiscount(base, Number.NaN)).toBe(base);
  });
});

describe('kapora ve ödemeler', () => {
  it('kapora kilitliyken de yazılır; tutar null -> tür null', () => {
    const next = withDeposit(locked, 500, 'cash');
    expect(next).toMatchObject({ deposit: 500, depositMethod: 'cash' });
    expect(withDeposit(next, null, 'card')).toMatchObject({ deposit: null, depositMethod: null });
    expect(withDeposit(base, 5, 'bogus' as never).depositMethod).toBeNull();
    expect(withDeposit(base, null)).toBe(base);
  });
  it('ödeme ekle / güncelle / sil kilitliyken de geçer, liste tarihe göre sıralı', () => {
    let order = withAddedPayment(locked, { id: 'p2', amount: 100, paidOn: '2026-12-10' });
    order = withAddedPayment(order, { id: 'p1', amount: 50, paidOn: '2026-12-05', method: 'card' });
    expect(order.payments.map((p) => p.id)).toEqual(['p1', 'p2']);
    order = withUpdatedPayment(order, 'p2', { paidOn: '2026-12-01', amount: 120 });
    expect(order.payments.map((p) => p.id)).toEqual(['p2', 'p1']);
    expect(order.payments[0]).toMatchObject({ amount: 120, method: null });
    expect(withUpdatedPayment(order, 'p2', { amount: 120 })).toBe(order);
    order = withoutPayment(order, 'p1');
    expect(order.payments.map((p) => p.id)).toEqual(['p2']);
    expect(withoutPayment(order, 'yok')).toBe(order);
  });
  it('geçersiz tutar ya da tarih no-op', () => {
    expect(withAddedPayment(base, { id: 'p', amount: 0, paidOn: '2026-12-10' })).toBe(base);
    expect(withAddedPayment(base, { id: 'p', amount: -5, paidOn: '2026-12-10' })).toBe(base);
    expect(withAddedPayment(base, { id: 'p', amount: 5, paidOn: '10.12.2026' })).toBe(base);
    const one = withAddedPayment(base, { id: 'p', amount: 5, paidOn: '2026-12-10' });
    expect(withUpdatedPayment(one, 'p', { amount: Number.NaN })).toBe(one);
  });
});

describe('aksesuar kalemleri', () => {
  it('kilitsizde ekler (not_ordered), kırpar, boş adı reddeder', () => {
    const next = withAddedItem(base, 'i1', { ...item, name: '  Korniş ' });
    expect(next.items).toEqual([{ id: 'i1', ...item, supplyStatus: 'not_ordered', supplyOrderedAt: null }]);
    expect(withAddedItem(base, 'i2', { ...item, name: '   ' })).toBe(base);
    expect(withAddedItem(base, 'i2', { ...item, quantity: Number.POSITIVE_INFINITY })).toBe(base);
  });
  it('kilitliyken ekle / düzenle / sil reddedilir', () => {
    const open = withAddedItem(base, 'i1', item);
    const closed = { ...open, lockedAt: locked.lockedAt };
    expect(withAddedItem(closed, 'i2', item)).toBe(closed);
    expect(withUpdatedItem(closed, 'i1', { ...item, quantity: 9 })).toBe(closed);
    expect(withoutItem(closed, 'i1')).toBe(closed);
  });
  it('düzenle ve sil; değişiklik yoksa aynı nesne', () => {
    const open = withAddedItem(base, 'i1', item);
    expect(withUpdatedItem(open, 'i1', item)).toBe(open);
    expect(withUpdatedItem(open, 'i1', { ...item, unitPrice: null }).items[0].unitPrice).toBeNull();
    expect(withoutItem(open, 'i1').items).toEqual([]);
    expect(withoutItem(open, 'yok')).toBe(open);
  });
});

describe('ürün durumu', () => {
  const tul: ProductLayer = { ...createTul(), id: 'l1', addons: [addon] };
  const gun: ProductLayer = { ...createGuneslik(), id: 'l2', included: false };
  const order = withAddedItem(withRoom(base, [tul, gun]), 'i1', item);

  it('katman, ek kalem ve aksesuar durumu değişir; kilitliyken de', () => {
    const lockedOrder = { ...order, lockedAt: locked.lockedAt };
    const a = withSupplyStatus(lockedOrder, { kind: 'layer', layerId: 'l1' }, 'in_shop');
    expect(a.rooms[0].windows[0].productLayers[0].supplyStatus).toBe('in_shop');
    const b = withSupplyStatus(a, { kind: 'addon', layerId: 'l1', addonId: 'a1' }, 'ordered');
    expect(b.rooms[0].windows[0].productLayers[0].addons[0].supplyStatus).toBe('ordered');
    expect(withSupplyStatus(b, { kind: 'item', itemId: 'i1' }, 'in_production').items[0].supplyStatus).toBe('in_production');
    expect(withSupplyStatus(order, { kind: 'layer', layerId: 'yok' }, 'ordered')).toBe(order);
    expect(withSupplyStatus(order, { kind: 'layer', layerId: 'l1' }, 'not_ordered')).toBe(order);
  });
  it('Hepsini Sipariş Verildi: yalnız dahil + not_ordered, ileri duruma dokunmaz', () => {
    const progressed = withSupplyStatus(order, { kind: 'item', itemId: 'i1' }, 'in_shop');
    const next = withAllOrdered(progressed);
    const [l1, l2] = next.rooms[0].windows[0].productLayers;
    expect(l1.supplyStatus).toBe('ordered');
    expect(l1.addons[0].supplyStatus).toBe('ordered');
    expect(l2.supplyStatus).toBe('not_ordered'); // dahil değil
    expect(next.items[0].supplyStatus).toBe('in_shop');
    expect(withAllOrdered(next)).toBe(next);
  });
});

describe('orderChangeRows (push satırları)', () => {
  it('yeni ödeme tam satır, kapora yalnız değişen sütun', () => {
    const after = withAddedPayment(withDeposit(base, 500, 'cash', '2026-12-10'), { id: 'p1', amount: 100, paidOn: '2026-12-10' });
    const built = buildPushPayloadFromRows(orderChangeRows(base, after));
    expect(built.ok && built.payload.tables.order_payments).toEqual([
      expect.objectContaining({ id: 'p1', order_id: 'o1', amount: 100, paid_on: '2026-12-10' }),
    ]);
    expect(built.ok && built.payload.tables.order_prices).toEqual([{ id: 'o1', deposit: 500, deposit_method: 'cash' }]);
    expect(built.ok && built.payload.tables.orders).toEqual([{ id: 'o1', deposit_on: '2026-12-10' }]);
  });
  it('ödeme silme tombstone (deleted), kalem silme adı boşaltır ve fiyat satırını da siler', () => {
    const open = withAddedItem(withAddedPayment(base, { id: 'p1', amount: 100, paidOn: '2026-12-10' }), 'i1', item);
    const built = buildPushPayloadFromRows(orderChangeRows(open, withoutItem(withoutPayment(open, 'p1'), 'i1')));
    expect(built.ok && built.payload.tables.order_payments).toEqual([{ id: 'p1', deleted: true }]);
    expect(built.ok && built.payload.tables.order_items).toEqual([{ id: 'i1', name: '', deleted: true }]);
    expect(built.ok && built.payload.tables.order_item_prices).toEqual([{ id: 'i1', deleted: true }]);
  });
  it('ürün durumu yalnız supply_status sütununu yazar', () => {
    const tul: ProductLayer = { ...createTul(), id: 'l1' };
    const order = withRoom(base, [tul]);
    const built = buildPushPayloadFromRows(orderChangeRows(order, withSupplyStatus(order, { kind: 'layer', layerId: 'l1' }, 'ordered')));
    expect(built.ok && built.payload.tables.product_layers).toEqual([{ id: 'l1', supply_status: 'ordered' }]);
  });
  it('değişiklik yoksa satır yok', () => {
    expect(orderChangeRows(base, base)).toEqual([]);
  });
});
