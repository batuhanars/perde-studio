import { useMeasurementStore } from './measurementStore';

const ms = () => useMeasurementStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;

let orderId: string;

beforeEach(() => {
  useMeasurementStore.setState({
    orders: [],
    orderNumberFloor: 0,
    selectedOrderId: null,
    rooms: [],
    selectedRoomId: null,
    selectedWindowId: null,
    historyByRoom: {},
  });
  orderId = ms().createOrder('c1');
});

describe('Sipariş Özeti store eylemleri', () => {
  it('sipariş iskonto, kapora ve kalemsiz doğar (null / boş)', () => {
    expect(order().discount).toBeNull();
    expect(order().deposit).toBeNull();
    expect(order().items).toEqual([]);
  });

  it('iskonto ve kapora yazılır, null ile boşaltılır, 0 ayrı saklanır', () => {
    ms().setOrderDiscount(orderId, 'amount', 22348);
    ms().setOrderDeposit(orderId, 73500);
    expect(order().discount).toBe(22348);
    expect(order().deposit).toBe(73500);

    ms().setOrderDiscount(orderId, 'amount', 0);
    expect(order().discount).toBe(0);
    ms().setOrderDiscount(orderId, 'amount', null);
    expect(order().discount).toBeNull();
  });

  it('aynı değer ya da geçersiz sayı no-op: orders referansı değişmez', () => {
    ms().setOrderDiscount(orderId, 'amount', 100);
    const before = ms().orders;
    ms().setOrderDiscount(orderId, 'amount', 100);
    ms().setOrderDeposit(orderId, null);
    ms().setOrderDiscount(orderId, 'amount', Number.NaN);
    ms().setOrderDeposit(orderId, Number.POSITIVE_INFINITY);
    ms().setOrderDiscount('yok', 'amount', 5);
    expect(ms().orders).toBe(before);
    expect(order().discount).toBe(100);
  });

  it('iskonto böleni: yazılınca eski tutarı ve yüzdeyi temizler, null üçünü de boşaltır', () => {
    expect(order().discountDivisor).toBeNull();
    ms().setOrderDiscount(orderId, 'amount', 500);
    ms().setOrderDiscount(orderId, 'divisor', 1.2);
    expect(order().discountDivisor).toBe(1.2);
    expect(order().discount).toBeNull();
    expect(order().discountPercent).toBeNull();

    // Eski yüzdeli sipariş: bölen yazılınca yüzde gider.
    useMeasurementStore.setState((state) => ({ orders: state.orders.map((o) => ({ ...o, discountDivisor: null, discountPercent: 10 })) }));
    ms().setOrderDiscount(orderId, 'divisor', 1.5);
    expect(order()).toMatchObject({ discountDivisor: 1.5, discountPercent: null, discount: null });

    ms().setOrderDiscount(orderId, 'divisor', null);
    expect(order()).toMatchObject({ discountDivisor: null, discountPercent: null, discount: null });
  });

  it('iskonto böleni: aynı değer, NaN, 1 ve altı, bilinmeyen sipariş no-op', () => {
    ms().setOrderDiscount(orderId, 'divisor', 1.2);
    const before = ms().orders;
    ms().setOrderDiscount(orderId, 'divisor', 1.2);
    ms().setOrderDiscount(orderId, 'divisor', Number.NaN);
    ms().setOrderDiscount(orderId, 'divisor', 1);
    ms().setOrderDiscount(orderId, 'divisor', 0.5);
    ms().setOrderDiscount(orderId, 'divisor', -3);
    ms().setOrderDiscount('yok', 'divisor', 2);
    expect(ms().orders).toBe(before);
  });

  it('teslim tarihi yazılır ve temizlenir', () => {
    ms().setDeliveryDate(orderId, '2026-11-03');
    expect(order().deliveryDate).toBe('2026-11-03');
    ms().setDeliveryDate(orderId, null);
    expect(order().deliveryDate).toBeNull();
  });

  it('başka siparişe dokunmaz', () => {
    const other = ms().createOrder('c1');
    const otherBefore = ms().orders.find((candidate) => candidate.id === other)!;
    ms().setOrderDiscount(orderId, 'amount', 5);
    ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 1 });
    expect(ms().orders.find((candidate) => candidate.id === other)).toBe(otherBefore);
  });

  it('kalem ekler: ad kırpılır, sona eklenir, id döner; boş ad ve bilinmeyen sipariş reddedilir', () => {
    const first = ms().addOrderItem(orderId, { name: '  Korniş ', quantity: 18, unit: 'mt', unitPrice: 250 });
    const second = ms().addOrderItem(orderId, { name: 'Halka', quantity: null, unit: 'adet', unitPrice: null });
    expect(first).not.toBeNull();
    expect(order().items).toEqual([
      { id: first, name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250, supplyStatus: 'not_ordered', supplyOrderedAt: null },
      { id: second, name: 'Halka', quantity: null, unit: 'adet', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null },
    ]);

    const before = ms().orders;
    expect(ms().addOrderItem(orderId, { name: '   ', quantity: 1, unit: 'mt', unitPrice: 1 })).toBeNull();
    expect(ms().addOrderItem('yok', { name: 'X', quantity: 1, unit: 'mt', unitPrice: 1 })).toBeNull();
    expect(ms().addOrderItem(orderId, { name: 'X', quantity: Number.NaN, unit: 'mt', unitPrice: 1 })).toBeNull();
    expect(ms().orders).toBe(before);
  });

  it('kalem günceller; aynı içerik, boş ad, bilinmeyen id no-op', () => {
    const id = ms().addOrderItem(orderId, { name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250 })!;
    const other = ms().addOrderItem(orderId, { name: 'Halka', quantity: 2, unit: 'adet', unitPrice: 5 })!;
    const otherItem = order().items[1];

    ms().updateOrderItem(orderId, id, { name: 'Korniş Çubuğu', quantity: null, unit: 'm2', unitPrice: 300 });
    expect(order().items[0]).toEqual({ id, name: 'Korniş Çubuğu', quantity: null, unit: 'm2', unitPrice: 300, supplyStatus: 'not_ordered', supplyOrderedAt: null });
    expect(order().items[1]).toBe(otherItem);
    expect(order().items[1].id).toBe(other);

    const before = ms().orders;
    ms().updateOrderItem(orderId, id, { name: 'Korniş Çubuğu', quantity: null, unit: 'm2', unitPrice: 300 });
    ms().updateOrderItem(orderId, id, { name: ' ', quantity: 1, unit: 'mt', unitPrice: 1 });
    ms().updateOrderItem(orderId, 'yok', { name: 'X', quantity: 1, unit: 'mt', unitPrice: 1 });
    expect(ms().orders).toBe(before);
  });

  it('kalem siler; bilinmeyen id no-op', () => {
    const id = ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 1 })!;
    ms().addOrderItem(orderId, { name: 'Halka', quantity: 1, unit: 'adet', unitPrice: 1 });

    const before = ms().orders;
    ms().removeOrderItem(orderId, 'yok');
    expect(ms().orders).toBe(before);

    ms().removeOrderItem(orderId, id);
    expect(order().items.map((item) => item.name)).toEqual(['Halka']);
  });

  it('oda geçmişine (undo) girmez ve rooms aynasını bozmaz', () => {
    ms().addRoom();
    const roomsBefore = ms().rooms;
    const historyBefore = ms().historyByRoom;
    ms().setOrderDiscount(orderId, 'amount', 10);
    ms().addOrderItem(orderId, { name: 'Korniş', quantity: 1, unit: 'mt', unitPrice: 1 });
    expect(ms().rooms).toBe(roomsBefore);
    expect(ms().historyByRoom).toBe(historyBefore);
  });
});
