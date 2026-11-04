import type { OrderContract } from './contract';
import {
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

describe('orderDeleteMessage (Teslim S1)', () => {
  it('onay metni: imzasız ve imzalı', () => {
    expect(orderDeleteMessage(null)).toBe('Bu işlem geri alınamaz.');
    expect(orderDeleteMessage(contractWith({}))).toBe('Bu işlem geri alınamaz.');
    expect(orderDeleteMessage(contractWith({ seller: true }))).toBe('İmzalı sözleşmesi de silinecek. Bu işlem geri alınamaz.');
  });
});

describe('customerDeleteMessage (Teslim S1)', () => {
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
