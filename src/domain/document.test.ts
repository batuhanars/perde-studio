import type { Fabric, PleatType, ShopSettings } from './catalog';
import { buildOrderDocument, documentFileName, shopInitials, type OrderDocumentInput } from './document';
import type { Order } from './order';
import { orderMoney } from './orderSummary';
import { formatMoney } from './pricing';
import type { ProductLayer, Room, WidthSegment, Window } from './types';

function pricing(quantity: number | null, unitPrice: number | null, extra: Partial<ProductLayer['pricing']> = {}) {
  return { fabricId: null, pleatTypeId: null, quantity, quantityManual: false, unitPrice, ...extra };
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
    brand: 'Taç',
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
const shop: ShopSettings = { fabricAllowanceCm: 20, shopName: 'Yıldırım Perde', shopAddress: 'Bursa', shopPhone: '0224' };

const tul = (id: string, quantity: number | null, unitPrice: number | null): ProductLayer => ({
  id,
  type: 'tul',
  width: null,
  height: null,
  pricing: pricing(quantity, unitPrice, { fabricId: 'f1', pleatTypeId: 'p1' }),
  note: 'TUL NOTU',
});
const fon = (id: string, hasRustik: boolean, width: number | null): ProductLayer => ({
  id,
  type: 'fon',
  side: 'left',
  width,
  height: null,
  hasRustik,
  pricing: pricing(10, 100),
  note: null,
});
const stor = (id: string, segmentId: string | null): ProductLayer => ({
  id,
  type: 'stor',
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
    deposit: null,
    lockedAt: '2026-10-12T10:00:00.000Z',
    items: [{ id: 'i1', name: 'Korniş', quantity: 2, unit: 'adet', unitPrice: 4500 }],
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

  it('(c) ürünsüz pencere ve oda düşer; notlar basılmaz', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms.map((room) => room.name)).toEqual(['SALON 1', 'MUTFAK']);
    expect(quote.rooms[0].windows).toHaveLength(2);
    expect(JSON.stringify(quote)).not.toContain('NOTU');
  });

  it('(d) "<Oda adı> · Pencere N" yalnız odada birden çok basılan pencere varken', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms[0].windows.map((window) => window.label)).toEqual(['salon 1 · Pencere 1', 'salon 1 · Pencere 2']);
    expect(quote.rooms[1].windows.map((window) => window.label)).toEqual([null]);
  });

  it('(e) etiketler: rüstik ve çok camlı pencerede cam numarası', () => {
    const quote = buildOrderDocument(build(), 'quote');
    expect(quote.rooms[0].windows[0].lines.map((line) => line.label)).toEqual(['Tül', 'Sol Fon · Rüstik']);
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
      'Aksesuar (iskonto dışı)',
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
    expect(withBoth.money.find((line) => line.label === 'İskonto')?.value).toBe('−1.000 TL');
    expect(withBoth.money.find((line) => line.label === 'Alınan Kapora')?.value).toBe('500 TL');
  });

  it('(h) eksik fiyat satırı sayısı doğru, yoksa satır yok', () => {
    // Mutfak tülünde miktar boş: 1 satır; kalemin fiyatı dolu
    expect(buildOrderDocument(build(), 'quote').missingPriceNote).toBe('1 satırın fiyatı eksik; toplama dahil değil.');
    const input = build();
    input.order.items.push({ id: 'i2', name: 'Halka', quantity: null, unit: 'adet', unitPrice: 5 });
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
    expect(quote.counts).toBe('3 oda · 5 pencere');
    expect(quote.header.orderNumber).toBe('Sipariş #142');
  });

  it('dosya adı ASCII ve müşteri adı içermez', () => {
    expect(documentFileName('quote', 142)).toBe('Teklif-142.pdf');
    expect(documentFileName('production', 142)).toBe('Imalat-Foyu-142.pdf');
    expect(buildOrderDocument(build(), 'production').fileName).toBe('Imalat-Foyu-142.pdf');
  });

  it('çizim modeli: mekanik adı bağlı camda, toplam ve yükseklikler', () => {
    const quote = buildOrderDocument(build(), 'quote');
    const sketch = quote.rooms[0].windows[1].sketch;
    expect(sketch.pieces.map((piece) => piece.labels)).toEqual([['STOR'], ['STOR']]);
    expect(sketch.overall).toEqual({ text: '200', missing: false });
    expect(sketch.leftHeight.text).toBe('250');
    expect(sketch.rightHeight.missing).toBe(true);
  });
});

describe('shopInitials', () => {
  it('ilk iki kelimenin baş harfleri, Türkçe büyük harf', () => {
    expect(shopInitials('Yıldırım Perde Dekorasyon')).toBe('YP');
    expect(shopInitials('ışık perde')).toBe('IP');
    expect(shopInitials('izmir perde')).toBe('İP');
  });
  it('tek kelime ilk iki harf; boş güvenli', () => {
    expect(shopInitials('Zengi')).toBe('ZE');
    expect(shopInitials('Z')).toBe('Z');
    expect(shopInitials('')).toBe('');
    expect(shopInitials('   ')).toBe('');
    expect(shopInitials(null)).toBe('');
  });
});
