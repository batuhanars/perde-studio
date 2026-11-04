import type { OrderContract } from './contract';
import {
  canDeleteCustomer,
  canDeleteOrder,
  countSignedContracts,
  customerDeleteMessage,
  orderDeleteMessage,
} from './deletion';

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

  it('arşivli + imzalı da silinir (Teslim S1), tek imza da', () => {
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({ customer: true, seller: true }))).toEqual({ ok: true });
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({ customer: true }))).toEqual({ ok: true });
    expect(canDeleteOrder({ archivedAt: AT }, contractWith({ seller: true }))).toEqual({ ok: true });
  });

  it('arşivsiz imzalı sipariş yine engelli', () => {
    expect(canDeleteOrder({ archivedAt: null }, contractWith({ seller: true })).ok).toBe(false);
  });

  it('onay metni: imzasız ve imzalı', () => {
    expect(orderDeleteMessage(null)).toBe('Bu işlem geri alınamaz.');
    expect(orderDeleteMessage(contractWith({}))).toBe('Bu işlem geri alınamaz.');
    expect(orderDeleteMessage(contractWith({ seller: true }))).toBe('İmzalı sözleşmesi de silinecek. Bu işlem geri alınamaz.');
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

  it('arşivli müşteri imzalı siparişi olsa da silinir; arşivsiz engelli (Teslim S1)', () => {
    const orders = [
      { customerId: 'c1', contract: null },
      { customerId: 'c1', contract: contractWith({ seller: true }) },
    ];
    expect(canDeleteCustomer(archived, orders)).toEqual({ ok: true });
    expect(canDeleteCustomer({ id: 'c1', archivedAt: null }, orders).ok).toBe(false);
  });

  it('onay metni: imzalı sözleşme sayısı yalnız bu müşterinin siparişlerinden', () => {
    const orders = [
      { customerId: 'c1', contract: null },
      { customerId: 'c1', contract: contractWith({ seller: true }) },
      { customerId: 'c1', contract: contractWith({ customer: true, seller: true }) },
      { customerId: 'c2', contract: contractWith({ customer: true }) },
    ];
    expect(countSignedContracts('c1', orders)).toBe(2);
    expect(customerDeleteMessage(0, 0)).toBe('Müşteri kalıcı olarak silinecek. Bu işlem geri alınamaz.');
    expect(customerDeleteMessage(3, 0)).toBe('Müşteri ve 3 siparişi kalıcı olarak silinecek. Bu işlem geri alınamaz.');
    expect(customerDeleteMessage(3, 2)).toBe(
      'Müşteri ve 3 siparişi kalıcı olarak silinecek. 2 imzalı sözleşme de silinecek. Bu işlem geri alınamaz.',
    );
  });
});
