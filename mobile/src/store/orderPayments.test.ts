import { useMeasurementStore } from './measurementStore';

// Teslim Revize AR: ödeme ekle / düzelt / sil; kilitli siparişte de çalışır.

const ms = () => useMeasurementStore.getState();
const order = () => ms().orders.find((candidate) => candidate.id === orderId)!;
const T0 = '2026-11-13T10:00:00.000Z';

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
    editingNote: null,
    editingRoomId: null,
    editingRoomDraft: '',
    editingRoomSelectAll: false,
  });
  orderId = ms().createOrder('c1');
});

describe('addOrderPayment', () => {
  it('yeni sipariş ödemesiz; ekleme kimlik döner ve tarihe göre sıralar (eşitse ekleme sırası)', () => {
    expect(order().payments).toEqual([]);
    const late = ms().addOrderPayment(orderId, 700, '2026-11-20')!;
    const early = ms().addOrderPayment(orderId, 20000, '2026-11-14')!;
    const tie = ms().addOrderPayment(orderId, 50, '2026-11-20')!;
    expect(order().payments.map((payment) => payment.id)).toEqual([early, late, tie]);
    expect(order().payments.map((payment) => payment.amount)).toEqual([20000, 700, 50]);
  });

  it('tutar 0, eksi, NaN ya da tarih bozuksa kayıt açılmaz; olmayan siparişe de eklenmez', () => {
    expect(ms().addOrderPayment(orderId, 0, '2026-11-14')).toBeNull();
    expect(ms().addOrderPayment(orderId, -1, '2026-11-14')).toBeNull();
    expect(ms().addOrderPayment(orderId, Number.NaN, '2026-11-14')).toBeNull();
    expect(ms().addOrderPayment(orderId, 10, '2026-02-31')).toBeNull();
    expect(ms().addOrderPayment(orderId, 10, 'bugün')).toBeNull();
    expect(ms().addOrderPayment('yok', 10, '2026-11-14')).toBeNull();
    expect(order().payments).toEqual([]);
  });
});

describe('updateOrderPayment / removeOrderPayment', () => {
  it('tutar ve tarih düzelir, sıra tarihe göre döner; geçersiz değer ve aynı değer no-op', () => {
    const a = ms().addOrderPayment(orderId, 100, '2026-11-14')!;
    const b = ms().addOrderPayment(orderId, 200, '2026-11-16')!;
    ms().updateOrderPayment(orderId, b, { paidOn: '2026-11-13' });
    expect(order().payments.map((payment) => payment.id)).toEqual([b, a]);
    ms().updateOrderPayment(orderId, a, { amount: 150 });
    expect(order().payments.find((payment) => payment.id === a)!.amount).toBe(150);

    const before = ms().orders;
    ms().updateOrderPayment(orderId, a, { amount: 0 });
    ms().updateOrderPayment(orderId, a, { paidOn: 'x' });
    ms().updateOrderPayment(orderId, a, { amount: 150 });
    ms().updateOrderPayment(orderId, 'yok', { amount: 5 });
    expect(ms().orders).toBe(before);
  });

  it('sil: satır gider; olmayan kimlik no-op (referans aynı)', () => {
    const a = ms().addOrderPayment(orderId, 100, '2026-11-14')!;
    const b = ms().addOrderPayment(orderId, 200, '2026-11-16')!;
    ms().removeOrderPayment(orderId, a);
    expect(order().payments.map((payment) => payment.id)).toEqual([b]);
    const before = ms().orders;
    ms().removeOrderPayment(orderId, 'yok');
    expect(ms().orders).toBe(before);
  });
});

describe('kilitli siparişte ödeme', () => {
  it('ekle, düzelt, sil kilitliyken de çalışır (kapora gibi)', () => {
    ms().lockOrder(orderId, T0);
    const id = ms().addOrderPayment(orderId, 12000, '2026-11-14')!;
    expect(id).not.toBeNull();
    expect(order().payments).toHaveLength(1);
    ms().updateOrderPayment(orderId, id, { amount: 13000, paidOn: '2026-11-15' });
    expect(order().payments[0]).toMatchObject({ amount: 13000, paidOn: '2026-11-15' });
    ms().removeOrderPayment(orderId, id);
    expect(order().payments).toEqual([]);
    expect(order().lockedAt).toBe(T0);
  });
});

describe('ödeme türü (Teslim Revize AU)', () => {
  it('ekleme türü yazar; türsüz null; bozuk değer null; düzeltme türü değiştirir ve kaldırır', () => {
    const plain = ms().addOrderPayment(orderId, 100, '2026-11-14')!;
    const typed = ms().addOrderPayment(orderId, 200, '2026-11-15', 'transfer')!;
    const bad = ms().addOrderPayment(orderId, 300, '2026-11-16', 'cek' as never)!;
    expect(order().payments.map((payment) => payment.method)).toEqual([null, 'transfer', null]);
    ms().updateOrderPayment(orderId, typed, { method: 'card' });
    expect(order().payments.find((payment) => payment.id === typed)!.method).toBe('card');
    ms().updateOrderPayment(orderId, typed, { method: null });
    expect(order().payments.find((payment) => payment.id === typed)!.method).toBeNull();
    const before = ms().orders;
    ms().updateOrderPayment(orderId, plain, { method: null });
    ms().updateOrderPayment(orderId, bad, { amount: 300 });
    expect(ms().orders).toBe(before);
  });

  it('kapora türü: tutarla yazılır; tutar boşalınca tür de null; kilitliyken çalışır', () => {
    expect(order().depositMethod).toBeNull();
    ms().setOrderDeposit(orderId, 12000, 'cash');
    expect(order()).toMatchObject({ deposit: 12000, depositMethod: 'cash' });
    ms().setOrderDeposit(orderId, 12000, 'card');
    expect(order().depositMethod).toBe('card');
    ms().lockOrder(orderId, T0);
    ms().setOrderDeposit(orderId, 15000, 'transfer');
    expect(order()).toMatchObject({ deposit: 15000, depositMethod: 'transfer' });
    ms().setOrderDeposit(orderId, null, 'cash');
    expect(order()).toMatchObject({ deposit: null, depositMethod: null });
    ms().updateOrderPayment(orderId, ms().addOrderPayment(orderId, 10, '2026-11-14', 'card')!, { method: 'cash' });
    expect(order().payments[0].method).toBe('cash');
  });
});
