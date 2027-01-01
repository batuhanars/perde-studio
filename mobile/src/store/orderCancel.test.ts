import { isOrderCancelled, orderBadge } from '@shared/domain/order';
import { useMeasurementStore } from './measurementStore';

// Teslim Revize BE: iptal sipariş tamamen salt okunur; iptal/geri alma eylemleri.
const T0 = '2026-12-22T10:00:00.000Z';
const ms = () => useMeasurementStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
let orderId: string;

beforeEach(() => {
  useMeasurementStore.setState({
    orders: [], orderNumberFloor: 0, selectedOrderId: null, rooms: [], selectedRoomId: null, selectedWindowId: null,
    historyByRoom: {}, editingNote: null, editingRoomId: null, editingRoomDraft: '', editingRoomSelectAll: false,
  });
  orderId = ms().createOrder('c1');
  ms().addRoom();
});

describe('cancelOrder / uncancelOrder', () => {
  it('iptal eder, rozet İptal olur; ikinci iptal no-op', () => {
    ms().cancelOrder(orderId, T0);
    expect(isOrderCancelled(order())).toBe(true);
    expect(orderBadge(order()).label).toBe('İptal');
    const after = ms().orders;
    ms().cancelOrder(orderId, '2027-01-01T00:00:00.000Z');
    expect(ms().orders).toBe(after);
    expect(order().cancelledAt).toBe(T0);
  });

  it('kilitli sipariş iptal edilir, kilit yerinde kalır; geri alınca Tamamlandı', () => {
    ms().lockOrder(orderId, T0);
    ms().cancelOrder(orderId, T0);
    expect(order().lockedAt).toBe(T0);
    ms().uncancelOrder(orderId);
    expect(order().cancelledAt).toBeNull();
    expect(order().lockedAt).toBe(T0);
  });

  it('kilitsiz sipariş geri alınınca Ölçü alınıyor (measuring)', () => {
    ms().cancelOrder(orderId, T0);
    ms().uncancelOrder(orderId);
    expect(order().status).toBe('measuring');
  });
});

describe('iptal siparişe yazma korumaları', () => {
  it('not, iskonto, ödeme, kalem, tarih ve oda eylemleri state\'e dokunmaz', () => {
    ms().cancelOrder(orderId, T0);
    const before = ms().orders;
    ms().setOrderNote(orderId, 'x');
    ms().setOrderDiscount(orderId, 'divisor', 5);
    ms().setDeliveryDate(orderId, '2027-01-01');
    ms().addOrderPayment(orderId, 10, '2026-12-22');
    ms().addOrderItem(orderId, { name: 'k', quantity: 1, unit: 'adet', unitPrice: 1 });
    ms().markAllOrdered(orderId);
    ms().setSupplyStatus(orderId, { kind: 'item', itemId: 'yok' }, 'ordered');
    ms().lockOrder(orderId, T0);
    expect(ms().orders).toBe(before);
  });
});
