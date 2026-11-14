import { canSavePayment, initialPaymentDraft, toggleMethod } from './paymentFormDraft';

// Teslim Revize AU: ödeme penceresi kipleri (yeni / düzelt) ve tür seçimi.

describe('initialPaymentDraft', () => {
  it('yeni ödeme kipi: tutar boş, tarih bugün, tür boş', () => {
    expect(initialPaymentDraft(null, '2026-11-14')).toEqual({ amount: null, paidOn: '2026-11-14', method: null });
  });

  it('düzeltme kipi: ödemeden doldurulur, bugün yok sayılır', () => {
    const payment = { id: 'a', paidOn: '2026-11-01', amount: 500, method: 'card' as const };
    expect(initialPaymentDraft(payment, '2026-11-14')).toEqual({ amount: 500, paidOn: '2026-11-01', method: 'card' });
  });
});

describe('canSavePayment', () => {
  it('tutar boş, 0, eksi ya da sonlu değilse pasif; türsüz olabilir', () => {
    const base = { paidOn: '2026-11-14', method: null };
    expect(canSavePayment({ ...base, amount: null })).toBe(false);
    expect(canSavePayment({ ...base, amount: 0 })).toBe(false);
    expect(canSavePayment({ ...base, amount: -3 })).toBe(false);
    expect(canSavePayment({ ...base, amount: Number.NaN })).toBe(false);
    expect(canSavePayment({ ...base, amount: 20000 })).toBe(true);
  });
});

describe('toggleMethod', () => {
  it('seçer, başka türe geçer, seçiliye tekrar dokunmak kaldırır', () => {
    expect(toggleMethod(null, 'transfer')).toBe('transfer');
    expect(toggleMethod('transfer', 'card')).toBe('card');
    expect(toggleMethod('card', 'card')).toBeNull();
  });
});
