import type { Fabric, PleatType, ShopSettings } from './catalog';
import { buildOrderDocument, documentFileName, windowSketch, type OrderDocumentInput } from './document';
import type { Order } from './order';
import { GIFT_LABEL, orderMoney, orderSummaryRows } from './orderSummary';
import { windowMissing } from './missing';
import { formatMoney } from './pricing';
import { createRustik, createTul } from './product';
import type { ProductLayer, Room, WidthSegment, Window } from './types';

function pricing(quantity: number | null, unitPrice: number | null, extra: Partial<ProductLayer['pricing']> = {}) {
  return { fabricId: null, variantId: null, pleatTypeId: null, quantity, quantityManual: false, unitPrice, ...extra };
}

function seg(id: string, sortIndex: number, kind: 'wall' | 'glass', width: number | null): WidthSegment {
  return { id, sortIndex, kind, width, note: null };
}

function win(id: string, sortIndex: number, layers: ProductLayer[], segments: WidthSegment[] = []): Window {
  return {
    id,
    sortIndex,
    widthSegments: segments,
    leftHeight: 250,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: 'PENCERE NOTU',
  };
}

const fabrics: Fabric[] = [
  {
    id: 'f1',
    category: 'fabric',
    brand: 'Taç', brandId: null,
    model: 'Linen',
    color: 'Gold',
    unit: 'mt',
    unitPrice: 670,
    priceUpdatedAt: null,
    lastUsedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
  },
];
const pleatTypes: PleatType[] = [{ id: 'p1', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null }];
const shop: ShopSettings = { fabricAllowanceCm: 20, shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224', shopLogo: null, shopTaxOffice: null, shopTaxNumber: null, minPliseM2: null, minMechanicalM2: null, quantityRoundStep: null, ribbonSpacingCm: null , deliveryReminderDays: null};

const tul = (id: string, quantity: number | null, unitPrice: number | null): ProductLayer => ({
  id,
  type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null },
  width: null,
  height: null,
  pricing: pricing(quantity, unitPrice, { fabricId: 'f1', variantId: null, pleatTypeId: 'p1' }),
  note: 'TUL NOTU',
});
const fon = (id: string, hasRustik: boolean, width: number | null): ProductLayer => ({
  id,
  type: 'fon', segmentId: null, included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: false, border: null, fringe: null, pompom: null },
  side: 'left',
  width,
  height: null,
  pricing: pricing(10, 100),
  note: null,
});
const stor = (id: string, segmentId: string | null): ProductLayer => ({
  id,
  type: 'stor', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: null,
  width: 100,
  height: 150,
  pricing: pricing(1.5, 1000),
  note: null,
  segmentId,
});

function build(overrides: Partial<Order> = {}): OrderDocumentInput {
  const rooms: Room[] = [
    {
      id: 'r1',
      sortIndex: 0,
      name: 'salon 1',
      windows: [
        win('w1', 0, [tul('l1', 9.71, 670), fon('l2', true, null)], [seg('a', 0, 'wall', 96), seg('b', 1, 'glass', 180)]),
        win('w2', 1, [stor('l3', 'g1'), stor('l4', 'g2')], [seg('g1', 0, 'glass', 100), seg('g2', 1, 'glass', 100)]),
        win('w3', 2, []),
      ],
    },
    { id: 'r2', sortIndex: 1, name: 'Boş Oda', windows: [win('w4', 0, [])] },
    { id: 'r3', sortIndex: 2, name: 'Mutfak', windows: [win('w5', 0, [tul('l5', null, 500)])] },
  ];
  const order: Order = {
    id: 'o1',
    customerId: 'c1',
    number: 142,
    status: 'measuring',
    orderDate: '2026-10-01T10:00:00.000Z',
    deliveryDate: null,
    modelNo: null,
    note: 'SIPARIS NOTU',
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: '2026-10-12T10:00:00.000Z',
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [{ id: 'i1', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 4500, supplyStatus: 'not_ordered', supplyOrderedAt: null }],
    rooms,
    ...overrides,
  };
  return { order, customer: { name: 'Kazım', address: null, phone: '0532' }, shop, fabrics, pleatTypes };
}

const lineCount = (doc: ReturnType<typeof buildOrderDocument>) =>
  doc.rooms.flatMap((room) => room.windows.flatMap((window) => window.lines)).length;

describe('buildOrderDocument', () => {
  it('(a) teklif ve föyde ürün satırı ve kalem sayısı eşit', () => {
    const input = build();
    const quote = buildOrderDocument(input, 'quote');
    const production = buildOrderDocument(input, 'production');
    expect(lineCount(quote)).toBe(5);
    expect(lineCount(production)).toBe(lineCount(quote));
    expect(production.accessories?.lines.length).toBe(quote.accessories?.lines.length);
  });

  it('(b) föy modelinde hiçbir yerde fiyat alanı yok', () => {
    const json = JSON.stringify(buildOrderDocument(build(), 'production'));
    for (const key of ['unitPrice', 'total', 'subtotal', 'money', 'missingPriceNote']) {
      expect(json).not.toContain(`"${key}"`);
    }
    expect(json).not.toContain('TL');
  });

  it('(c) ürünsüz pencere ve oda düşer; pencere/katman notları basılmaz', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms.map((room) => room.name)).toEqual(['SALON 1', 'MUTFAK']);
    expect(quote.rooms[0].windows).toHaveLength(2);
    // Sipariş notu modelde var (A-e); başka not yok.
    expect(JSON.stringify({ ...quote, note: null })).not.toContain('NOTU');
  });

  it('(d) "<Oda adı> · Pencere N" yalnız odada birden çok basılan pencere varken', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms[0].windows.map((window) => window.label)).toEqual(['salon 1 · Pencere 1', 'salon 1 · Pencere 2']);
    expect(quote.rooms[1].windows.map((window) => window.label)).toEqual([null]);
  });

  it('(e) etiketler: çok camlı pencerede cam numarası; fon etiketinde rustik eki yok (B-d)', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms[0].windows[0].lines.map((line) => line.label)).toEqual(['Tül', 'Sol Fon']);
    expect(quote.rooms[0].windows[1].lines.map((line) => line.label)).toEqual(['Stor 1 · Cam 1', 'Stor 2 · Cam 2']);
  });

  it('(e2) kumaşa pile eklenir, seçilmemişse "—"', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms[0].windows[0].lines[0].fabric).toBe("Taç – Linen – Gold · 3'lü");
    expect(quote.rooms[0].windows[0].lines[1].fabric).toBe('—');
  });

  it('(f) ölçü: fon/mekanik boşta ? (eksik), tül boşta — (eksik değil)', () => {
    const quote = buildOrderDocument(build(), 'quote');
    const [tulLine, fonLine] = quote.rooms[0].windows[0].lines;
    expect(fonLine.width).toEqual({ text: '?', missing: true });
    expect(fonLine.height).toEqual({ text: '?', missing: true });
    // tül genişliği pencere toplamından (96+180), yüksekliği boş
    expect(tulLine.width).toEqual({ text: '276', missing: false });
    expect(tulLine.height).toEqual({ text: '—', missing: false });
    const storLine = quote.rooms[0].windows[1].lines[0];
    expect(storLine.width).toEqual({ text: '100', missing: false });
    // parçasız pencerede tül genişliği toplamdan da gelmez
    expect(quote.rooms[1].windows[0].lines[0].width).toEqual({ text: '—', missing: false });
  });

  it('(g) tutar satırları orderMoney ile aynı; iskonto/kapora null → "—"', () => {
    const input = build();
    const money = orderMoney(input.order);
    const quote = buildOrderDocument(input, 'quote');
    const value = (label: string) => quote.money.find((line) => line.label === label)?.value;
    expect(quote.money.map((line) => line.label)).toEqual([
      'Liste Toplamı',
      'İskonto',
      'Anlaşılan Tutar',
      'Aksesuar',
      'Genel Toplam',
      'Alınan Kapora',
      'Kalan',
    ]);
    expect(value('Liste Toplamı')).toBe(formatMoney(money.listTotal));
    expect(value('Genel Toplam')).toBe(formatMoney(money.grandTotal));
    expect(value('Kalan')).toBe(formatMoney(money.remaining));
    expect(value('İskonto')).toBe('—');
    expect(value('Alınan Kapora')).toBe('—');

    const withBoth = buildOrderDocument(build({ discount: 1000, deposit: 500 }), 'quote');
    expect(withBoth.money.find((line) => line.label === 'İskonto')?.value).toBe('1.000 TL');
    // Eksi işareti değerde değil ayrı alanda (AO4): çift eksi yok.
    expect(withBoth.money.find((line) => line.label === 'İskonto')?.sign).toBe('−');
    expect(withBoth.money.find((line) => line.label === 'Alınan Kapora')?.value).toBe('500 TL');
  });

  it('iskonto yüzdeli siparişte teklif satırı özetle aynı etiket/değeri taşır', () => {
    const input = build({ discountPercent: 10 });
    const money = orderMoney(input.order);
    const line = buildOrderDocument(input, 'quote').money.find((candidate) => candidate.label.startsWith('İskonto'));
    expect(line?.label).toBe('İskonto %10');
    expect(line?.value).toBe(formatMoney(money.listTotal * 0.1));
    expect(line?.sign).toBe('−');
  });

  it('(h) eksik fiyat satırı sayısı doğru, yoksa satır yok', () => {
    // Mutfak tülünde miktar boş: 1 satır; kalemin fiyatı dolu
    expect(buildOrderDocument(build(), 'quote').missingPriceNote).toBe('1 satırın fiyatı eksik; toplama dahil değil.');
    const input = build();
    input.order.items.push({ id: 'i2', name: 'Halka', quantity: null, unit: 'adet', unitPrice: 5, supplyStatus: 'not_ordered', supplyOrderedAt: null });
    expect(buildOrderDocument(input, 'quote').missingPriceNote).toBe('2 satırın fiyatı eksik; toplama dahil değil.');
    const complete = build({
      rooms: [{ id: 'r', sortIndex: 0, name: 'S', windows: [win('w', 0, [stor('l', null)])] }],
      items: [],
    });
    expect(buildOrderDocument(complete, 'quote').missingPriceNote).toBeNull();
    expect(buildOrderDocument(complete, 'quote').accessories).toBeNull();
  });

  it('(i) tarih lockedAt değerinden; teslim boşsa "—"', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.header.date).toBe('12.10.2026');
    expect(quote.delivery).toBe('—');
    expect(buildOrderDocument(build({ deliveryDate: '2026-11-05' }), 'quote').delivery).toBe('05.11.2026');
    expect(quote.counts).toBe('2 oda · 3 pencere'); // basılmayan oda ve pencere sayılmaz
    expect(quote.header).not.toHaveProperty('orderNumber');
  });

  it('dosya adı küçük harf ASCII, müşteri adı eklenir, numara yok; ad yoksa yalnız önek (P1-1)', () => {
    expect(documentFileName('quote')).toBe('teklif.pdf');
    expect(documentFileName('quote', 'Ayşe Yılmaz')).toBe('teklif-ayse-yilmaz.pdf');
    expect(documentFileName('production', 'Çağrı Öztürk')).toBe('imalat-foyu.pdf');
    expect(documentFileName('quote', '—')).toBe('teklif.pdf');
    expect(buildOrderDocument(build(), 'production').fileName).toBe('imalat-foyu-142.pdf'); // müşteri adı yok, sipariş no var (BH)
    expect(buildOrderDocument(build(), 'quote').fileName).toBe('teklif-kazim.pdf');
    expect(documentFileName('quote', 'Ayşe Yılmaz', 2)).toBe('teklif-ayse-yilmaz-2.pdf');
    expect(documentFileName('production', 'Ayşe Yılmaz', 3, 57)).toBe('imalat-foyu-57.pdf');
    expect(documentFileName('production', null, 2)).toBe('imalat-foyu.pdf');
    expect(buildOrderDocument({ ...build(), sequence: 2 }, 'quote').fileName).toBe('teklif-kazim-2.pdf');
  });

  it('hediye: birim fiyat 0 -> "Hediye" (birim ve tutar), null -> "—"; toplama 0 girer, eksik sayılmaz', () => {
    const input = build({
      items: [
        { id: 'i1', name: 'Halka', quantity: 20, unit: 'adet', unitPrice: 0, supplyStatus: 'not_ordered', supplyOrderedAt: null },
        { id: 'i2', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 100, supplyStatus: 'not_ordered', supplyOrderedAt: null },
        { id: 'i3', name: 'Ray', quantity: 1, unit: 'adet', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null },
      ],
    });
    const quote = buildOrderDocument(input, 'quote');
    expect(quote.accessories?.lines[0]).toMatchObject({ unitPrice: GIFT_LABEL, total: GIFT_LABEL });
    expect(quote.accessories?.lines[2]).toMatchObject({ unitPrice: '—', total: '—' });
    expect(quote.accessories?.subtotal).toBe(formatMoney(200));
    expect(orderMoney(input.order).missingItemPriceCount).toBe(1);
  });

  it('sipariş notu modele girer; model no girmez', () => {
    const quote = buildOrderDocument(build({ note: 'satır 1\nsatır 2', modelNo: 'MODEL-A12' }), 'quote');
    expect(quote.note).toBe('satır 1\nsatır 2');
    expect(JSON.stringify(quote)).not.toContain('MODEL-A12');
    expect(buildOrderDocument(build({ note: null }), 'quote').note).toBeNull();
  });

  it('çizim modeli: mekanik adı bağlı camda, toplam ve yükseklikler', () => {
    const quote = buildOrderDocument(build(), 'quote');
    const sketch = quote.rooms[0].windows[1].sketch;
    expect(sketch.layers.map((layer) => [layer.name, layer.segmentId, layer.included])).toEqual([
      ['Stor', 'g1', true],
      ['Stor', 'g2', true],
    ]);
    expect(sketch.overall).toEqual({ text: '200', missing: false });
    expect(sketch.leftHeight.text).toBe('250');
    expect(sketch.rightHeight.missing).toBe(true);
  });

  it('çizim modeli seçenekleri taşır (çıta, renk, süs çizimi için)', () => {
    const quote = buildOrderDocument(build(), 'quote');
    const layers = quote.rooms[0].windows[1].sketch.layers;
    expect(layers[0].options).toEqual({ color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false });
  });
});

describe('perde rengi (Teslim Revize AQ)', () => {
  it('çizim modeli rengi taşır, belge satırları ve özet metinlerinde renk yok', () => {
    const input = build();
    const colored = input.order.rooms.map((room) => ({
      ...room,
      windows: room.windows.map((window) => ({
        ...window,
        productLayers: window.productLayers.map((layer) =>
          layer.type === 'stor' || layer.type === 'tul' ? ({ ...layer, options: { ...layer.options, color: '#6D1F2F' } } as ProductLayer) : layer
        ),
      })),
    }));
    for (const kind of ['quote', 'production'] as const) {
      const doc = buildOrderDocument({ ...input, order: { ...input.order, rooms: colored } }, kind);
      const sketches = doc.rooms.flatMap((room) => room.windows.map((window) => window.sketch));
      expect(sketches.flatMap((sketch) => sketch.layers).some((layer) => (layer.options as { color?: string } | undefined)?.color === '#6D1F2F')).toBe(true);
      const text = JSON.stringify(doc.rooms.flatMap((room) => room.windows.flatMap((window) => window.lines)));
      expect(text).not.toContain('#6D1F2F');
      expect(text.toLowerCase()).not.toContain('6d1f2f');
    }
  });
});

describe('rustik ve tül ölçüsü satırları (Teslim Revize B)', () => {
  const rooms = (layers: ProductLayer[]): Room[] => [
    { id: 'r1', sortIndex: 0, name: 'Salon', windows: [{ ...win('w1', 0, layers, [seg('a', 0, 'glass', 100), seg('b', 1, 'wall', 264)]), leftHeight: 250, rightHeight: 250 }] },
  ];

  it('rustik satırı: etiket Rustik, genişlik sütunu uzunluk (elle; pencere toplamı değil, H3), yükseklik —, birim mt', () => {
    const rustik: ProductLayer = { ...createRustik(), width: 364, pricing: pricing(3.64, 2850, { fabricId: 'f1' }) };
    const quote = buildOrderDocument(build({ rooms: rooms([rustik]) }), 'quote');
    const line = quote.rooms[0].windows[0].lines[0];
    expect(line.label).toBe('Rustik · perde seçilmemiş');
    expect(line.width).toEqual({ text: '364', missing: false });
    expect(line.height).toEqual({ text: '—', missing: false });
    expect(line.quantity).toBe('3,64 mt');
    expect(line.total).toBe(formatMoney(3.64 * 2850));
  });

  it('çift tül (C4-a): Tül 1 / Tül 2; ön değer yok, boş ölçü — (isteğe bağlı), elle değer görünür', () => {
    const second: ProductLayer = { ...createTul(), height: 240, width: 180 };
    const quote = buildOrderDocument(build({ rooms: rooms([createTul(), second]) }), 'quote');
    const lines = quote.rooms[0].windows[0].lines;
    expect(lines.map((line) => line.label)).toEqual(['Tül 1', 'Tül 2']);
    expect(lines[0].width).toEqual({ text: '—', missing: false });
    expect(lines[0].height).toEqual({ text: '—', missing: false });
    expect(lines[1].width.text).toBe('180');
    expect(lines[1].height.text).toBe('240');
    // Öneri için genişlik yok: miktar boş.
    expect(lines[0].quantity).toBe('—');
  });

  it('sol ≠ sağ ise tül yüksekliği boş kalır (—), eksik sayılmaz', () => {
    const input = build({ rooms: rooms([createTul()]) });
    input.order.rooms[0].windows[0].rightHeight = 251;
    const line = buildOrderDocument(input, 'quote').rooms[0].windows[0].lines[0];
    expect(line.height).toEqual({ text: '—', missing: false });
  });
});

describe('zincir yönü etiketi (Teslim Revize B-f)', () => {
  const room = (layers: ProductLayer[], segs: WidthSegment[]): Room[] => [
    { id: 'r1', sortIndex: 0, name: 'Salon', windows: [win('w1', 0, layers, segs)] },
  ];
  const glass2 = [seg('g1', 0, 'glass', 100), seg('g2', 1, 'glass', 100)];

  it('seçenekli tipte etikete ek yok, zincir yönü seçenek özetinde tek yerde (Revize T2); zincirsiz stor özet almaz', () => {
    const a = { ...stor('s1', 'g1'), chainSide: 'right' as const };
    const b = stor('s2', 'g2');
    const input = build({ rooms: room([a, b], glass2) });
    for (const kind of ['quote', 'production'] as const) {
      const lines = buildOrderDocument(input, kind).rooms[0].windows[0].lines;
      expect(lines.map((line) => line.label)).toEqual(['Stor 1 · Cam 1', 'Stor 2 · Cam 2']);
      expect(lines.map((line) => line.options)).toEqual(['Zincir Sağ', null]);
    }
  });

  it('özet satırında ek etikette değil, seçenek özetinde; eksik ölçü sayımı değişmez', () => {
    const a = { ...stor('s1', 'g1'), chainSide: 'left' as const };
    const input = build({ rooms: room([a], glass2) });
    const rows = orderSummaryRows(input.order, [], []);
    expect(rows[0].rows[0].label).toBe('Stor 1');
    expect(rows[0].rows[0].options).toBe('Zincir Sol');
    const without = { ...a, chainSide: null };
    expect(windowMissing(win('w1', 0, [a], glass2))).toEqual(windowMissing(win('w1', 0, [without], glass2)));
  });
});

describe('çizim modeli katmanları (Teslim C1)', () => {
  it('tür, fon tarafı, cam, zincir yönü, tuval adı ve ölçüsü modele girer', () => {
    const quote = buildOrderDocument(build(), 'quote');
    const first = quote.rooms[0].windows[0].sketch.layers;
    expect(first.map((layer) => [layer.type, layer.name, layer.measure])).toEqual([
      ['tul', 'Tül', '276 × ?'],
      ['fon', 'Fon', null],
    ]);
    expect(first[1].side).toBe('left');
    const second = quote.rooms[0].windows[1].sketch.layers;
    expect(second.map((layer) => [layer.segmentId, layer.chainSide, layer.measure])).toEqual([
      ['g1', null, '100 × 150'],
      ['g2', null, '100 × 150'],
    ]);
  });
});

describe('windowSketch dışa açık çizim modeli (Web S3a)', () => {
  it('belge modelindeki pencere çizimiyle birebir aynı (paneldeki çizim = PDF çizimi)', () => {
    const input = build();
    const quote = buildOrderDocument(input, 'quote');
    const windows = input.order.rooms.flatMap((room) => room.windows);
    const sketches = quote.rooms.flatMap((room) => room.windows.map((window) => window.sketch));
    expect(sketches.length).toBeGreaterThan(0);
    // Teklifte ürünü olan pencereler basılır; her biri kendi `windowSketch` çıktısına eşit olmalı.
    const printed = windows.filter((w) => w.productLayers.length > 0);
    expect(printed.map((w) => windowSketch(w, input.shop.ribbonSpacingCm))).toEqual(sketches);
  });

  it('şerit aralığı modele girer', () => {
    const w = build().order.rooms[0].windows[0];
    expect(windowSketch(w, 12).ribbonSpacingCm).toBe(12);
  });
});
