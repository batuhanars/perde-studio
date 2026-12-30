import { buildContractDocument, buildContractSnapshot } from './contract';
import type { Order } from './order';
import { formatDeliveryDate, orderMoney, orderMoneyRows } from './orderSummary';
import { formatMoney } from './pricing';
import { createTul } from './product';
import type { ProductLayer, Room } from './types';

// Teslim Revize AR: kaporadan sonraki ödemeler, hesap + satırlar + sözleşme.

function listOf(total: number): Room[] {
  const base = createTul();
  const layer = { ...base, id: 'l1', pricing: { ...base.pricing, quantity: 1, quantityManual: true, unitPrice: total } } as ProductLayer;
  return [
    {
      id: 'r1', sortIndex: 0, name: 'Salon',
      windows: [{ id: 'w1', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: [layer], canvasPosition: { x: 0, y: 0 }, note: null }],
    },
  ];
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1', customerId: 'c1', number: 1, status: 'measuring', orderDate: '2026-11-13T10:00:00.000Z', deliveryDate: null, modelNo: null, note: null,
    archivedAt: null, discount: null, discountPercent: null, discountDivisor: null, discountIncludesItems: true, paymentTerms: null, deposit: null,
    depositMethod: null, payments: [], lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, contract: null, items: [], rooms: [],
    ...overrides,
  };
}

const PAYMENTS = [
  { id: 'p1', paidOn: '2026-11-14', amount: 20000, method: null },
  { id: 'p2', paidOn: '2026-11-20', amount: 5000.5, method: null },
];

describe('orderMoney: ödemeler', () => {
  it('ödemesiz: Kalan = Genel Toplam − Kapora (eski sonuç birebir)', () => {
    const money = orderMoney(order({ rooms: listOf(50000), deposit: 12000 }));
    expect(money.paymentsTotal).toBe(0);
    expect(money.remaining).toBe(38000);
  });

  it('12.000 kapora + 20.000 ödeme -> Kalan 18.000; ikinci ödeme de düşer; negatif olabilir', () => {
    const base = { rooms: listOf(50000), deposit: 12000 };
    expect(orderMoney(order({ ...base, payments: [PAYMENTS[0]] })).remaining).toBe(18000);
    const both = orderMoney(order({ ...base, payments: PAYMENTS }));
    expect(both.paymentsTotal).toBe(25000.5);
    expect(both.remaining).toBeCloseTo(12999.5, 2);
    expect(orderMoney(order({ rooms: listOf(1000), deposit: 12000, payments: PAYMENTS })).remaining).toBeLessThan(0);
  });

  it('kapora boşken de ödeme düşer', () => {
    expect(orderMoney(order({ rooms: listOf(30000), payments: [PAYMENTS[0]] })).remaining).toBe(10000);
  });
});

describe('orderMoneyRows: ödeme satırları', () => {
  const keys = (o: Order) => orderMoneyRows(o, orderMoney(o)).map((row) => row.key);

  it('ödeme yoksa liste bugünkü gibi (iki kip)', () => {
    expect(keys(order({ discountIncludesItems: true }))).toEqual(['listTotal', 'accessories', 'discount', 'grandTotal', 'deposit', 'remaining']);
    expect(keys(order({ discountIncludesItems: false }))).toEqual(['listTotal', 'discount', 'agreed', 'accessories', 'grandTotal', 'deposit', 'remaining']);
  });

  it('kaporadan sonra her ödeme bir satır, sonra Kalan; etiket "Ödeme · GG.AA.YYYY", işaret eksi', () => {
    const o = order({ rooms: listOf(50000), deposit: 12000, payments: PAYMENTS });
    const rows = orderMoneyRows(o, orderMoney(o));
    expect(rows.map((row) => row.key)).toEqual(['listTotal', 'accessories', 'discount', 'grandTotal', 'deposit', 'payment', 'payment', 'remaining']);
    const payments = rows.filter((row) => row.key === 'payment');
    expect(payments.map((row) => row.label)).toEqual(['Ödeme · 14.11.2026', 'Ödeme · 20.11.2026']);
    expect(payments.map((row) => row.value)).toEqual([formatMoney(20000), formatMoney(5000.5)]);
    expect(payments.map((row) => row.sign)).toEqual(['−', '−']);
    expect(formatDeliveryDate('2026-11-14')).toBe('14.11.2026');
    expect(rows[rows.length - 1]).toMatchObject({ key: 'remaining', value: formatMoney(orderMoney(o).remaining) });
  });

  it('satır anahtarı ödeme kimliğine bağlı ve benzersiz', () => {
    const o = order({ payments: PAYMENTS });
    const ids = orderMoneyRows(o, orderMoney(o)).filter((row) => row.key === 'payment').map((row) => row.paymentId);
    expect(ids).toEqual(['p1', 'p2']);
  });
});

describe('sözleşme: alınan ödemeler (Teslim Revize AT)', () => {
  const shop = { shopName: 'Dükkân', shopAddress: null, shopPhone: null, shopTaxOffice: null, shopTaxNumber: null };
  const customer = { name: 'Ayşe', address: null, phone: null };
  const build = (o: Order) => buildContractDocument({ order: o, customer, shop: shop as never, clauses: [] });

  it('ödemesiz: üç kutu, Kalan = Tutar − Kapora', () => {
    const doc = build(order({ rooms: listOf(50000), deposit: 12000 }));
    expect(doc.money.map((box) => box.label)).toEqual(['Tutar', 'Kapora', 'Kalan']);
    expect(doc.money[2].value).toBe(formatMoney(38000));
  });

  it('kapora + ödemeler: dört kutu, Kalan Sipariş Özeti ile aynı', () => {
    const o = order({ rooms: listOf(50000), deposit: 12000, payments: PAYMENTS });
    const doc = build(o);
    expect(doc.money.map((box) => box.label)).toEqual(['Tutar', 'Kapora', 'Alınan Ödeme', 'Kalan']);
    expect(doc.money[2].value).toBe(formatMoney(orderMoney(o).paymentsTotal));
    expect(doc.money[3].value).toBe(formatMoney(orderMoney(o).remaining));
  });

  it('sahibi örneği: 210.000, kapora yok, ödemeler 155.000 -> Kalan 55.000', () => {
    const doc = build(order({
      rooms: listOf(210000),
      payments: [{ id: 'a', paidOn: '2026-11-01', amount: 100000, method: null }, { id: 'b', paidOn: '2026-11-05', amount: 55000, method: null }],
    }));
    expect(doc.money.map((box) => box.value)).toEqual([formatMoney(210000), '—', formatMoney(155000), formatMoney(55000)]);
  });

  it('anlık görüntü: ek teklif ödemeleri taşır, Kalan sözleşmeyle aynı; sonraki ödeme saklı görüntüyü değiştirmez', () => {
    const input = { order: order({ rooms: listOf(50000), deposit: 12000, payments: [PAYMENTS[0]] }), customer, shop: shop as never, clauses: [], fabrics: [], pleatTypes: [], variants: [] };
    const snapshot = buildContractSnapshot(input as never);
    const quoteRemaining = snapshot.quote.money.find((row) => row.label === 'Kalan');
    expect(quoteRemaining?.value).toBe(snapshot.document.money[snapshot.document.money.length - 1].value);
    expect(snapshot.quote.money.some((row) => row.label.startsWith('Ödeme'))).toBe(true);
    const frozen = JSON.stringify(snapshot);
    buildContractSnapshot({ ...input, order: { ...input.order, payments: PAYMENTS } } as never);
    expect(JSON.stringify(snapshot)).toBe(frozen);
    expect(snapshot.document.money[3].value).toBe(formatMoney(18000));
  });
});
