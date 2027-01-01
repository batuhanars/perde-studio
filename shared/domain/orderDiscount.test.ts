import { newOrder, type Order } from './order';
import { discountPreview, discountText, initialDiscountKind, readDiscountText, storedDiscount, withDiscount } from './orderDiscount';
import { orderMoney } from './orderSummary';

const base: Order = {
  ...newOrder({ id: 'o1', customerId: 'c1', number: 1, orderDate: '2026-12-01T10:00:00.000Z' }),
  items: [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet', unitPrice: 35000, supplyStatus: 'not_ordered', supplyOrderedAt: null }],
};
const locked: Order = { ...base, lockedAt: '2026-12-02T10:00:00.000Z' };

describe('withDiscount', () => {
  it('tutar, yüzde ve bölen: yalnız yazılan dolu kalır', () => {
    const full = { ...base, discount: 50, discountPercent: 10, discountDivisor: 1.5 };
    expect(withDiscount(full, 'amount', 2000)).toMatchObject({ discount: 2000, discountPercent: null, discountDivisor: null });
    expect(withDiscount(full, 'percent', 10)).toMatchObject({ discount: null, discountPercent: 10, discountDivisor: null });
    expect(withDiscount(full, 'divisor', 1.2)).toMatchObject({ discount: null, discountPercent: null, discountDivisor: 1.2 });
    expect(withDiscount(full, 'amount', null)).toMatchObject({ discount: null, discountPercent: null, discountDivisor: null });
  });

  it('35.000 TL üstünde üç tür doğru tutarı verir', () => {
    expect(orderMoney(withDiscount(base, 'amount', 2000)).grandTotal).toBe(33000);
    expect(orderMoney(withDiscount(base, 'percent', 10)).grandTotal).toBe(31500);
    expect(orderMoney(withDiscount(base, 'divisor', 1.2)).grandTotal).toBe(29166.67);
  });

  it('geçersiz değer, aynı değer ve kilitli sipariş değişmez', () => {
    for (const value of [1, 0.5, -3, Number.NaN]) expect(withDiscount(base, 'divisor', value)).toBe(base);
    for (const value of [-1, 100.5, Number.NaN]) expect(withDiscount(base, 'percent', value)).toBe(base);
    for (const value of [-1, Number.POSITIVE_INFINITY]) expect(withDiscount(base, 'amount', value)).toBe(base);
    expect(withDiscount(base, 'amount', null)).toBe(base);
    const set = withDiscount(base, 'divisor', 1.5);
    expect(withDiscount(set, 'divisor', 1.5)).toBe(set);
    expect(withDiscount(locked, 'amount', 10)).toBe(locked);
  });

  it('0 saklanır, tutar kuruşa yuvarlanır', () => {
    expect(withDiscount(base, 'amount', 0).discount).toBe(0);
    expect(withDiscount(base, 'amount', 10.126).discount).toBe(10.13);
  });
});

describe('pencere', () => {
  it('siparişin kendi türü, yoksa en son numaralı iskontolu iş, yoksa tutar', () => {
    const percent = { ...base, number: 5, discountPercent: 10 };
    const divisor = { ...base, number: 9, discountDivisor: 1.2 };
    expect(initialDiscountKind(base, [])).toBe('amount');
    expect(initialDiscountKind(base, [divisor, percent, { ...base, number: 12 }])).toBe('divisor');
    expect(initialDiscountKind(percent, [divisor])).toBe('percent');
    expect(storedDiscount(base)).toBeNull();
  });

  it('açılış metni yalnız yazılı türde dolu', () => {
    const order = { ...base, discount: 1250.5 };
    expect(discountText(order, 'amount')).toBe('1250,5');
    expect(discountText(order, 'percent')).toBe('');
  });

  it('metin: tutarda nokta binlik, bölen ve yüzdede virgül ondalık', () => {
    expect(readDiscountText('amount', '2.000')).toEqual({ value: 2000, valid: true });
    expect(readDiscountText('divisor', '1,2')).toEqual({ value: 1.2, valid: true });
    expect(readDiscountText('percent', '12,5')).toEqual({ value: 12.5, valid: true });
    expect(readDiscountText('percent', ' ')).toEqual({ value: null, valid: true });
    expect(readDiscountText('percent', '101').valid).toBe(false);
    expect(readDiscountText('divisor', '1').valid).toBe(false);
    expect(readDiscountText('amount', 'abc').valid).toBe(false);
  });

  it('canlı karşılık hesapla aynı', () => {
    expect(discountPreview({ ...base, discountIncludesItems: true }, 'amount', 2000)).toMatch(/2\.000.*Genel Toplam 33\.000/);
    expect(discountPreview(base, 'percent', 101)).toBeNull();
    expect(discountPreview(base, 'amount', null)).toBeNull();
  });
});
