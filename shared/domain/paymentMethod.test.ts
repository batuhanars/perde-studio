import { buildContractDocument } from './contract';
import { normalizePaymentMethod, PAYMENT_METHODS, paymentMethodLabel, type Order } from './order';
import { orderMoney, orderMoneyRows } from './orderSummary';
import { formatMoney } from './pricing';

// Teslim Revize AU: ödeme türü, etiketler ve hesaba etkisizlik.

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: '2026-11-13T10:00:00.000Z', deliveryDate: null, modelNo: null, note: null,
    archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null,
    depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [],
    ...overrides,
  };
}

const labels = (o: Order) => orderMoneyRows(o, orderMoney(o)).filter((row) => row.key === 'deposit' || row.key === 'payment').map((row) => row.label);

describe('ödeme türü listesi', () => {
  it('üç sabit değer, bu sırayla; bilinmeyen değer null', () => {
    expect(PAYMENT_METHODS.map((method) => method.label)).toEqual(['Nakit', 'Havale/EFT', 'Kredi Kartı']);
    expect(paymentMethodLabel('transfer')).toBe('Havale/EFT');
    expect(normalizePaymentMethod('card')).toBe('card');
    for (const bad of ['cek', '', null, undefined, 5, 'CASH']) expect(normalizePaymentMethod(bad)).toBeNull();
  });
});

describe('orderMoneyRows etiketleri', () => {
  it('ödeme: türlü "Ödeme · GG.AA.YYYY · Tür", türsüz bugünkü gibi', () => {
    const o = order({
      payments: [
        { id: 'a', paidOn: '2026-11-14', amount: 100, method: 'transfer' },
        { id: 'b', paidOn: '2026-11-15', amount: 100, method: null },
      ],
    });
    expect(labels(o)).toEqual(['Alınan Kapora', 'Ödeme · 14.11.2026 · Havale/EFT', 'Ödeme · 15.11.2026']);
  });

  it('kapora: türlü "Alınan Kapora · Nakit"; tür yoksa ya da kapora boşsa bugünkü gibi', () => {
    expect(labels(order({ deposit: 12000, depositMethod: 'cash' }))[0]).toBe('Alınan Kapora · Nakit');
    expect(labels(order({ deposit: 12000, depositMethod: null }))[0]).toBe('Alınan Kapora');
    expect(labels(order({ deposit: null, depositMethod: 'cash' }))[0]).toBe('Alınan Kapora');
  });
});

describe('tür hesabı etkilemez; sözleşmede görünmez', () => {
  it('Kalan ve toplamlar türden bağımsız', () => {
    const base = { deposit: 12000, payments: [{ id: 'a', paidOn: '2026-11-14', amount: 500, method: null }] };
    const typed = { deposit: 12000, depositMethod: 'card' as const, payments: [{ id: 'a', paidOn: '2026-11-14', amount: 500, method: 'cash' as const }] };
    expect(orderMoney(order(typed))).toEqual(orderMoney(order(base)));
  });

  it('sözleşme belgesinde tür metni yok', () => {
    const doc = buildContractDocument({
      order: order({ deposit: 12000, depositMethod: 'transfer', payments: [{ id: 'a', paidOn: '2026-11-14', amount: 500, method: 'card' }] }),
      customer: { name: 'Ayşe', address: null, phone: null },
      shop: { shopName: 'D', shopAddress: null, shopPhone: null, shopTaxOffice: null, shopTaxNumber: null } as never,
      clauses: [],
    });
    const text = JSON.stringify(doc);
    for (const word of ['Nakit', 'Havale', 'Kredi', 'transfer', 'card']) expect(text).not.toContain(word);
    expect(doc.money.map((box) => box.value)).toContain(formatMoney(500));
  });
});
