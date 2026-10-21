import type { OrderContract } from './contract';
import { canDeleteCustomer, canDeleteOrder, CUSTOMER_SIGNED_REASON, ORDER_SIGNED_REASON } from './deletion';

const SIG = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };
const AT = '2026-10-21T08:00:00.000Z';

function contractWith(parts: { customer?: boolean; seller?: boolean }): OrderContract {
  return {
    snapshot: {} as OrderContract['snapshot'],
    customerSignature: parts.customer ? SIG : null,
    customerSignedAt: parts.customer ? AT : null,
    sellerSignature: parts.seller ? SIG : null,
    sellerSignedAt: parts.seller ? AT : null,
  } as OrderContract;
}

describe('canDeleteOrder (Teslim D-e)', () => {
  it('aktif sipariş silinemez', () => {
    expect(canDeleteOrder({ archivedAt: null }, null).ok).toBe(false);
  });

  it('arşivli + imzasız silinir (sözleşme kaydı yok ya da imzasız)', () => {
    expect(canDeleteOrder({ archivedAt: AT }, null)).toEqual({ ok: true });
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({}))).toEqual({ ok: true });
  });

  it('arşivli + tek imza bile varsa silinemez, sebep metni döner', () => {
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({ customer: true }))).toEqual({ ok: false, reason: ORDER_SIGNED_REASON });
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({ seller: true }))).toEqual({ ok: false, reason: ORDER_SIGNED_REASON });
    expect(ORDER_SIGNED_REASON).toBe('Bu siparişin imzalı sözleşmesi var, silinemez. Arşivde kalabilir.');
  });
});

describe('canDeleteCustomer (Teslim D-e)', () => {
  const archived = { id: 'c1', archivedAt: AT };

  it('aktif müşteri silinemez', () => {
    expect(canDeleteCustomer({ id: 'c1', archivedAt: null }, []).ok).toBe(false);
  });

  it('arşivli müşteri, imzasız siparişlerle ya da siparişsiz silinir', () => {
    expect(canDeleteCustomer(archived, [])).toEqual({ ok: true });
    expect(canDeleteCustomer(archived, [{ customerId: 'c1', contract: null }])).toEqual({ ok: true });
  });

  it('siparişlerden biri imzalıysa silinemez (sipariş aktif ya da arşivli olsun)', () => {
    const orders = [
      { customerId: 'c1', contract: null },
      { customerId: 'c1', contract: contractWith({ seller: true }) },
    ];
    expect(canDeleteCustomer(archived, orders)).toEqual({ ok: false, reason: CUSTOMER_SIGNED_REASON });
    expect(CUSTOMER_SIGNED_REASON).toBe('Bu müşterinin imzalı siparişi var, silinemez. Arşivde kalabilir.');
  });

  it('başka müşterinin imzalı siparişi engellemez', () => {
    expect(canDeleteCustomer(archived, [{ customerId: 'c2', contract: contractWith({ customer: true }) }]).ok).toBe(true);
  });
});
