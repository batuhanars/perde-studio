import type { ShopSettings } from './catalog';
import {
  buildContractDocument,
  buildContractSnapshot,
  contractProductTypeLabels,
  contractStatus,
  hasAnySignature,
  parseContractSnapshot,
  signaturePadSubtitle,
  signatureLabel,
  signOrderContract,
  type ContractDocumentInput,
  type OrderContract,
} from './contract';
import type { ContractClause } from './contractClause';
import type { Order } from './order';
import { orderMoney } from './orderSummary';
import { formatMoney } from './pricing';
import type { Signature } from './signature';
import type { ProductLayer, Room, Window } from './types';

const SIG: Signature = { width: 1000, height: 400, strokes: [[0, 0, 300, 0]] };
const SHORT: Signature = { width: 1000, height: 400, strokes: [[0, 0, 5, 0]] };
const T0 = '2026-10-15T10:00:00.000Z';
const T1 = '2026-10-15T11:30:00.000Z';

const shop: ShopSettings = { fabricAllowanceCm: 20, shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224', shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null , deliveryReminderDays: null};

function pricing(quantity: number | null, unitPrice: number | null) {
  return { fabricId: null, variantId: null, pleatTypeId: null, quantity, quantityManual: false, unitPrice };
}
const tul = (id: string): ProductLayer => ({ id, type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: null, height: null, pricing: pricing(10, 100), note: null });
const fon = (id: string): ProductLayer => ({
  id,
  type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null },
  side: 'left',
  width: null,
  height: null,
  pricing: pricing(10, 100),
  note: null,
});
const stor = (id: string): ProductLayer => ({
  id,
  type: 'stor', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: null,
  width: 100,
  height: 150,
  pricing: pricing(1, 500),
  note: null,
  segmentId: null,
});
const win = (id: string, sortIndex: number, layers: ProductLayer[]): Window => ({
  id,
  sortIndex,
  widthSegments: [],
  leftHeight: 250,
  rightHeight: null,
  productLayers: layers,
  canvasPosition: { x: 0, y: 0 },
  note: null,
});

function clause(id: string, sortIndex: number, text: string, archivedAt: string | null = null): ContractClause {
  return { id, sortIndex, text, archivedAt };
}

function input(overrides: Partial<Order> = {}, clauses: ContractClause[] = [clause('k1', 0, 'Birinci')]): ContractDocumentInput {
  const rooms: Room[] = [
    { id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, [stor('a'), fon('b'), tul('c'), stor('d')]), win('w2', 1, [])] },
    { id: 'r2', sortIndex: 1, name: 'Mutfak', windows: [win('w3', 0, [fon('e')])] },
  ];
  const order: Order = {
    id: 'o1',
    customerId: 'c1',
    number: 142,
    status: 'measuring',
    orderDate: T0,
    deliveryDate: '2026-11-05',
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: 500,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: 300,
    depositMethod: null, payments: [],
    lockedAt: T0,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms,
    ...overrides,
  };
  return { order, customer: { name: 'Kazım', address: 'Nilüfer', phone: '0532' }, shop, clauses };
}

describe('buildContractDocument', () => {
  it('perde türleri tekrarsız ve ürün tipi sırasında (Tül, Fon, Stor)', () => {
    const { order } = input();
    expect(contractProductTypeLabels(order)).toEqual(['Tül', 'Fon', 'Stor']);
    expect(buildContractDocument(input()).summary.find((row) => row.label === 'Perde türleri')?.value).toBe('Tül, Fon, Stor');
  });

  it('ürünsüz siparişte perde türleri satırı "—"', () => {
    const doc = buildContractDocument(input({ rooms: [] }));
    expect(doc.summary.find((row) => row.label === 'Perde türleri')?.value).toBe('—');
  });

  it('aksesuar satırı yalnız kalem varken; "N kalem"', () => {
    const none = buildContractDocument(input());
    expect(none.summary.map((row) => row.label)).toEqual(['Sipariş kapsamı', 'Perde türleri', 'Teslim tarihi']);

    const items = [
      { id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet' as const, unitPrice: 100, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null },
      { id: 'i2', name: 'Halka', quantity: 2, unit: 'adet' as const, unitPrice: 10, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null },
    ];
    const some = buildContractDocument(input({ items }));
    expect(some.summary.map((row) => row.label)).toEqual(['Sipariş kapsamı', 'Perde türleri', 'Aksesuar', 'Teslim tarihi']);
    expect(some.summary.find((row) => row.label === 'Aksesuar')?.value).toBe('2 kalem');
  });

  it('kapsam özetteki sayımla aynı; teslim tarihi GG.AA.YYYY, boşsa "—"', () => {
    const doc = buildContractDocument(input());
    expect(doc.summary[0].value).toBe('2 oda · 3 pencere');
    expect(doc.summary.find((row) => row.label === 'Teslim tarihi')?.value).toBe('05.11.2026');
    expect(
      buildContractDocument(input({ deliveryDate: null })).summary.find((row) => row.label === 'Teslim tarihi')?.value,
    ).toBe('—');
  });

  it('tutar / kapora / kalan orderMoney ile aynı; kapora boşsa "—"', () => {
    const data = input();
    const money = orderMoney(data.order);
    const doc = buildContractDocument(data);
    expect(doc.money.map((box) => box.value)).toEqual([
      formatMoney(money.grandTotal),
      formatMoney(300),
      formatMoney(money.remaining),
    ]);
    expect(doc.money[2].tone).toBe('hero');
    expect(buildContractDocument(input({ deposit: null })).money[1].value).toBe('—');
  });

  it('taraflar; müşteri yoksa "—", firma adı boş dizge değil null alanlar korunur', () => {
    const doc = buildContractDocument(input());
    expect(doc.seller).toEqual({ name: 'Yıldırım Perde', address: 'Bursa', phone: '0224', taxOffice: null, taxNumber: null });
    expect(doc.buyer).toEqual({ name: 'Kazım', address: 'Nilüfer', phone: '0532' });
    expect(doc).not.toHaveProperty('orderNumber');
    expect(buildContractDocument({ ...input(), customer: null }).buyer.name).toBe('—');
  });

  it('maddeler: arşivlenmiş atlanır, sıraya göre dizilir, numara sıradan türer', () => {
    const doc = buildContractDocument(
      input({}, [clause('k2', 1, 'İkinci'), clause('k0', 0, 'Birinci'), clause('kx', 2, 'Silinmiş', T1), clause('k3', 3, 'Üçüncü')]),
    );
    expect(doc.clauses).toEqual(['Birinci', 'İkinci', 'Üçüncü']);
  });

  it('görüntü JSON gidiş-dönüşü ve teklif modelini taşır (C3 eki)', () => {
    const data = input();
    const snapshot = buildContractSnapshot({ ...data, fabrics: [], pleatTypes: [] });
    expect(snapshot.quote.kind).toBe('quote');
    expect(parseContractSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(parseContractSnapshot('{}')).toBeNull();
    expect(parseContractSnapshot('bozuk')).toBeNull();
  });
});

describe('signOrderContract', () => {
  const snapshot = buildContractSnapshot({ ...input(), fabrics: [], pleatTypes: [] });
  const other = buildContractSnapshot({ ...input({}, [clause('kz', 0, 'Başka')]), fabrics: [], pleatTypes: [] });

  it('ilk imza kaydı ve görüntüyü kurar; imza + zaman çift', () => {
    const contract = signOrderContract(null, 'customer', SIG, T0, snapshot)!;
    expect(contract.snapshot).toBe(snapshot);
    expect(contract.customerSignature).toEqual(SIG);
    expect(contract.customerSignedAt).toBe(T0);
    expect(contract.sellerSignature).toBeNull();
    expect(contract.sellerSignedAt).toBeNull();
  });

  it('ikinci imza ve yenileme görüntüyü değiştirmez', () => {
    const first = signOrderContract(null, 'customer', SIG, T0, snapshot)!;
    const second = signOrderContract(first, 'seller', SIG, T1, other)!;
    expect(second.snapshot).toBe(snapshot);
    const renewed = signOrderContract(second, 'customer', { ...SIG, width: 900 }, T1, other)!;
    expect(renewed.snapshot).toBe(snapshot);
    expect(renewed.customerSignature?.width).toBe(900);
    expect(renewed.customerSignedAt).toBe(T1);
    expect(renewed.sellerSignedAt).toBe(T1);
  });

  it('çok kısa çizgi reddedilir', () => {
    expect(signOrderContract(null, 'seller', SHORT, T0, snapshot)).toBeNull();
  });
});

describe('contractStatus, signatureLabel, hasAnySignature', () => {
  const snapshot = buildContractSnapshot({ ...input(), fabrics: [], pleatTypes: [] });
  const base: OrderContract = {
    snapshot,
    customerSignature: null,
    customerSignedAt: null,
    sellerSignature: null,
    sellerSignedAt: null,
    customerNationalId: null,
    reopenedAt: null,
  };

  it('durum metinleri', () => {
    expect(contractStatus(null).text).toBe('İmza bekleniyor');
    expect(contractStatus({ ...base, customerSignature: SIG, customerSignedAt: T0 }).text).toBe(
      'Müşteri imzaladı, satıcı imzası bekleniyor',
    );
    expect(contractStatus({ ...base, sellerSignature: SIG, sellerSignedAt: T0 }).text).toBe(
      'Satıcı imzaladı, müşteri imzası bekleniyor',
    );
    const done = contractStatus({ ...base, customerSignature: SIG, customerSignedAt: T0, sellerSignature: SIG, sellerSignedAt: T1 });
    expect(done.kind).toBe('complete');
    expect(done.text).toMatch(/^İmzalandı · \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  });

  it('etiketler', () => {
    expect(signatureLabel('seller', 'Yıldırım Perde', null)).toBe('Satıcı · Yıldırım Perde');
    expect(signatureLabel('customer', 'Kazım', T0)).toMatch(/^Alıcı · Kazım · imzalandı \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  });

  it('hasAnySignature', () => {
    expect(hasAnySignature(null)).toBe(false);
    expect(hasAnySignature(base)).toBe(false);
    expect(hasAnySignature({ ...base, sellerSignature: SIG, sellerSignedAt: T0 })).toBe(true);
  });

  it('imza modalı alt başlığı: toplam yoksa o parça yazılmaz', () => {
    expect(signaturePadSubtitle({ name: 'Kazım', orderNumber: 142, total: formatMoney(142500) })).toBe(
      `Kazım · Sipariş #142 · ${formatMoney(142500)} · Ölçüler teyit edilmiştir.`,
    );
    expect(signaturePadSubtitle({ name: 'Kazım', orderNumber: 142, total: formatMoney(0) })).toBe(
      'Kazım · Sipariş #142 · Ölçüler teyit edilmiştir.',
    );
  });
});
