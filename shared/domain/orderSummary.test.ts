import type { Fabric, PleatType } from './catalog';
import type { Order, OrderItem } from './order';
import {
  accessoriesLabel,
  buildOrderItemInput,
  deliveryDateFromPicker,
  deliveryDateToPickerValue,
  discountDisplay,
  formatDeliveryDate,
  itemTotal,
  orderDateFromDay,
  orderMoney,
  orderMoneyRows,
  orderSummaryNotIncludedGroups,
  orderSummaryRows,
  orderWarningText,
  summarySubtitle,
} from './orderSummary';
import { orderDay } from './archiveSearch';
import type { ProductLayer, Room, Window } from './types';
import { createRustik } from './product';
import { formatMoney } from './pricing';

function priced(quantity: number | null, unitPrice: number | null, extra: Partial<ProductLayer['pricing']> = {}) {
  return { fabricId: null, variantId: null, pleatTypeId: null, quantity, quantityManual: false, unitPrice, ...extra };
}

function tul(id: string, quantity: number | null, unitPrice: number | null, fabricId: string | null = null): ProductLayer {
  return { id, type: 'tul', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null, gather: null }, width: null, height: null, pricing: priced(quantity, unitPrice, { fabricId }), note: null };
}

function guneslik(id: string, quantity: number | null, unitPrice: number | null): ProductLayer {
  return { id, type: 'guneslik', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], options: { color: null }, width: null, height: null, pricing: priced(quantity, unitPrice), note: null };
}

function stor(id: string, quantity: number | null, unitPrice: number | null): ProductLayer {
  return {
    id,
    type: 'stor', included: true, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null, addons: [], pairId: null, pairPart: null, options: { color: null, drive: { kind: null, power: null, side: null }, jumboFrame: null, slatCount: 0, slatColor: null, slatColorOther: null, laser: false }, chainSide: null,
    width: 100,
    height: 150,
    pricing: priced(quantity, unitPrice),
    note: null,
    segmentId: null,
  };
}

function win(id: string, layers: ProductLayer[]): Window {
  return {
    id,
    sortIndex: 0,
    widthSegments: [],
    leftHeight: null,
    rightHeight: null,
    productLayers: layers,
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

function room(id: string, name: string, windows: Window[]): Room {
  return { id, sortIndex: 0, name, windows };
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    customerId: 'c1',
    number: 1,
    status: 'measuring',
    orderDate: '2026-10-12T10:00:00.000Z',
    deliveryDate: null,
    modelNo: null,
    note: null,
    archivedAt: null,
    discount: null,
    discountPercent: null,
    discountDivisor: null,
    discountIncludesItems: false,
    paymentTerms: null,
    deposit: null,
    depositMethod: null, payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms: [],
    ...overrides,
  };
}

/** Tek satırda `total` TL tutan sipariş gövdesi: miktar 1 × birim fiyat. */
function listOf(total: number): Room[] {
  return [room('r1', 'Salon', [win('w1', [tul('l1', 1, total)])])];
}

describe('orderMoney: iskonto yüzdesi (Teslim Revize A)', () => {
  it('12.345,67 TL ve %7,5 -> 925,93 TL (kuruşa yuvarlı); zincir buradan akar', () => {
    const money = orderMoney(order({ rooms: listOf(12345.67), discountPercent: 7.5 }));
    expect(money.discount).toBe(925.93);
    expect(money.agreed).toBeCloseTo(11419.74, 2);
  });

  it('%0 -> 0 TL; %100 -> tüm liste', () => {
    expect(orderMoney(order({ rooms: listOf(1000), discountPercent: 0 })).discount).toBe(0);
    expect(orderMoney(order({ rooms: listOf(1000), discountPercent: 100 })).agreed).toBe(0);
  });

  it('eski tutarlı sipariş değişmez; yüzde doluyken discount yok sayılır', () => {
    expect(orderMoney(order({ rooms: listOf(1000), discount: 250 })).discount).toBe(250);
    expect(orderMoney(order({ rooms: listOf(1000), discount: 250, discountPercent: 10 })).discount).toBe(100);
  });
});

describe('orderMoney: iskonto böleni (Teslim Revize AG)', () => {
  it('35.000 / 1,2 -> iskonto 5.833,33, sonuç 29.166,67', () => {
    const money = orderMoney(order({ rooms: listOf(35000), discountDivisor: 1.2 }));
    expect(money.discount).toBe(5833.33);
    expect(money.agreed).toBeCloseTo(29166.67, 2);
    expect(money.grandTotal).toBeCloseTo(29166.67, 2);
  });

  it('kapsam kuralı: aksesuar dahilse taban liste + aksesuar; değilse yalnız liste, aksesuar eklenir', () => {
    const items = [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet' as const, unitPrice: 12000, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null }];
    const included = orderMoney(order({ rooms: listOf(24000), items, discountDivisor: 1.2, discountIncludesItems: true }));
    expect(included.discount).toBe(6000);
    expect(included.grandTotal).toBeCloseTo(30000, 2);
    const apart = orderMoney(order({ rooms: listOf(35000), items, discountDivisor: 1.2, discountIncludesItems: false }));
    expect(apart.discount).toBe(5833.33);
    expect(apart.grandTotal).toBeCloseTo(29166.67 + 12000, 2);
  });

  it('bölen yüzdeden ve tuttardan önce gelir; boşsa eski hesap aynen', () => {
    expect(orderMoney(order({ rooms: listOf(1000), discountDivisor: 2, discountPercent: 10, discount: 250 })).discount).toBe(500);
    expect(orderMoney(order({ rooms: listOf(1000), discountPercent: 10 })).discount).toBe(100);
    expect(orderMoney(order({ rooms: listOf(1000), discount: 250 })).discount).toBe(250);
  });
});

describe('discountDisplay (A-c)', () => {
  const show = (overrides: Partial<Order>, total = 12500) => {
    const o = order({ rooms: listOf(total), ...overrides });
    return discountDisplay(o, orderMoney(o));
  };

  it('yüzdeli: etiket sonuna yüzde, ondalık virgülle; değer eksi TL', () => {
    expect(show({ discountPercent: 10 })).toEqual({ label: 'İskonto %10', value: '−1.250 TL' });
    expect(show({ discountPercent: 7.5 }).label).toBe('İskonto %7,5');
    expect(show({ discountPercent: 0 })).toEqual({ label: 'İskonto %0', value: '0 TL' });
  });

  it('bölenli: etiket yalın (bölen belgeye yazılmaz), değer eksi TL', () => {
    expect(show({ discountDivisor: 1.2 }, 35000)).toEqual({ label: 'İskonto', value: '−5.833,33 TL' });
  });

  it('eski tutarlı: etiket yalın; ikisi de boş: "—"', () => {
    expect(show({ discount: 500 })).toEqual({ label: 'İskonto', value: '−500 TL' });
    expect(show({})).toEqual({ label: 'İskonto', value: '—' });
  });
});

describe('orderMoney: Ö1 para zinciri', () => {
  it('tasarım örneği: 160.348 - 22.348 = 138.000; + 4.500 = 142.500; kapora 73.500 -> kalan 69.000', () => {
    const items: OrderItem[] = [{ id: 'i1', name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250, supplyStatus: 'not_ordered', supplyOrderedAt: null }];
    const money = orderMoney(order({ rooms: listOf(160348), discount: 22348, deposit: 73500, items }));
    expect(money.listTotal).toBe(160348);
    expect(money.discount).toBe(22348);
    expect(money.agreed).toBe(138000);
    expect(money.accessories).toBe(4500);
    expect(money.grandTotal).toBe(142500);
    expect(money.deposit).toBe(73500);
    expect(money.remaining).toBe(69000);
    expect(money.missingPriceCount).toBe(0);
  });

  it('perdecinin kağıdı: 110.669 - 22.669 = 88.000; aksesuar yok; kapora 70.000 -> kalan 18.000', () => {
    const money = orderMoney(order({ rooms: listOf(110669), discount: 22669, deposit: 70000 }));
    expect(money.agreed).toBe(88000);
    expect(money.accessories).toBe(0);
    expect(money.grandTotal).toBe(88000);
    expect(money.remaining).toBe(18000);
  });

  it('null iskonto/kapora hesapta 0 sayılır ve siparişte null kalır; 0 yazılırsa 0', () => {
    const base = order({ rooms: listOf(1000) });
    const money = orderMoney(base);
    expect(money.discount).toBe(0);
    expect(money.deposit).toBe(0);
    expect(money.agreed).toBe(1000);
    expect(money.remaining).toBe(1000);
    expect(base.discount).toBeNull();
    expect(base.deposit).toBeNull();

    const zero = order({ rooms: listOf(1000), discount: 0, deposit: 0 });
    expect(orderMoney(zero)).toMatchObject({ discount: 0, deposit: 0, remaining: 1000 });
    expect(zero.discount).toBe(0);
  });

  it('fiyatı eksik satır toplama katılmaz, missingPriceCount sayar (miktar null, fiyat null, ikisi null)', () => {
    const rooms = [
      room('r1', 'Salon', [win('w1', [tul('a', 2, 100), tul('b', null, 100), guneslik('c', 3, null), stor('d', null, null)])]),
    ];
    const money = orderMoney(order({ rooms }));
    expect(money.listTotal).toBe(200);
    expect(money.missingPriceCount).toBe(3);
  });

  it('fiyatı eksik aksesuar kalemi toplama katılmaz ve ayrı sayılır', () => {
    const items: OrderItem[] = [
      { id: 'i1', name: 'Korniş', quantity: 2, unit: 'mt', unitPrice: 50, supplyStatus: 'not_ordered', supplyOrderedAt: null },
      { id: 'i2', name: 'Halka', quantity: null, unit: 'adet', unitPrice: 5, supplyStatus: 'not_ordered', supplyOrderedAt: null },
    ];
    const money = orderMoney(order({ items }));
    expect(money.accessories).toBe(100);
    expect(money.missingItemPriceCount).toBe(1);
    expect(money.missingPriceCount).toBe(0);
  });

  it('negatif anlaşılan tutar ve negatif kalan olduğu gibi döner', () => {
    const money = orderMoney(order({ rooms: listOf(1000), discount: 1500, deposit: 200 }));
    expect(money.agreed).toBe(-500);
    expect(money.remaining).toBe(-700);

    const over = orderMoney(order({ rooms: listOf(1000), deposit: 1250 }));
    expect(over.remaining).toBe(-250);
  });

  it('ürün yokken hepsi 0', () => {
    expect(orderMoney(order())).toEqual({
      listTotal: 0,
      discount: 0,
      agreed: 0,
      accessories: 0,
      grandTotal: 0,
      deposit: 0,
      paymentsTotal: 0,
      remaining: 0,
      missingPriceCount: 0,
      missingItemPriceCount: 0,
    });
  });
});

describe('itemTotal', () => {
  it('miktar × birim fiyat; biri null ise null; ara yuvarlama yok', () => {
    expect(itemTotal({ quantity: 18, unitPrice: 250 })).toBe(4500);
    expect(itemTotal({ quantity: null, unitPrice: 250 })).toBeNull();
    expect(itemTotal({ quantity: 2, unitPrice: null })).toBeNull();
    expect(itemTotal({ quantity: 0, unitPrice: 250 })).toBe(0);
    expect(itemTotal({ quantity: 1.5, unitPrice: 0.1 })).toBeCloseTo(0.15, 10);
  });
});

describe('teslim tarihi (Ö3)', () => {
  it('YYYY-MM-DD saklanır, GG.AA.YYYY gösterilir; null ve bozuk değer —', () => {
    expect(formatDeliveryDate('2026-10-05')).toBe('05.10.2026');
    expect(formatDeliveryDate('2026-12-31')).toBe('31.12.2026');
    expect(formatDeliveryDate(null)).toBe('—');
    expect(formatDeliveryDate('bozuk')).toBe('—');
  });

  it('seçiciden gelen yerel Date günü kaymadan yazılır (gün sınırı)', () => {
    // Yerel saatle kurulan Date: yerel yıl/ay/gün okunur, UTC'ye çevrilmez.
    expect(deliveryDateFromPicker(new Date(2026, 9, 12, 0, 0, 0))).toBe('2026-10-12');
    expect(deliveryDateFromPicker(new Date(2026, 9, 12, 23, 59, 59))).toBe('2026-10-12');
    expect(deliveryDateFromPicker(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(deliveryDateFromPicker(new Date(2025, 11, 31, 23, 59))).toBe('2025-12-31');
  });

  it('gidiş-dönüş: seçici -> saklama -> gösterim', () => {
    expect(formatDeliveryDate(deliveryDateFromPicker(new Date(2026, 2, 9, 23, 30)))).toBe('09.03.2026');
  });
});

describe('orderSummaryRows (Ö4)', () => {
  const fabrics: Fabric[] = [
    {
      id: 'f1',
      category: 'fabric',
      brand: 'Taç', brandId: null,
      model: 'Gold',
      color: 'V2',
      unit: 'mt',
      unitPrice: 670,
      priceUpdatedAt: null,
      lastUsedAt: null,
      createdAt: '2026-10-01T00:00:00.000Z',
      archivedAt: '2026-10-02T00:00:00.000Z', // arşivli kumaş da bulunur
    },
  ];
  const pleatTypes: PleatType[] = [{ id: 'p1', sortIndex: 0, name: "3'lü", ratio: 3, archivedAt: null }];

  it('ölçü ekranıyla aynı sıra; ürünsüz oda listelenmez; numaralı etiketler', () => {
    const rooms = [
      room('r1', 'Salon', [
        win('w1', [tul('a', 10, 100, 'f1'), guneslik('b', 2, 50)]),
        win('w2', [stor('c', 3, 10), stor('d', null, 10)]),
      ]),
      room('r2', 'Boş Oda', [win('w3', [])]),
      room('r3', 'Yatak', []),
      room('r4', 'Mutfak', [win('w4', [guneslik('e', 1, 10), guneslik('f', 1, 10)])]),
    ];
    const groups = orderSummaryRows({ rooms }, fabrics, pleatTypes);

    expect(groups.map((group) => group.roomName)).toEqual(['Salon', 'Mutfak']);
    expect(groups[0].rows.map((row) => row.layerId)).toEqual(['a', 'b', 'c', 'd']);
    expect(groups[0].rows.map((row) => row.label)).toEqual(['Tül', 'Güneşlik', 'Stor 1', 'Stor 2']);
    expect(groups[1].rows.map((row) => row.label)).toEqual(['Güneşlik 1', 'Güneşlik 2']);
  });

  it('satır alanları ve oda ara toplamı yalnız fiyatı tam satırlar', () => {
    const rooms = [
      room('r1', 'Salon', [win('w1', [tul('a', 10, 100, 'f1'), guneslik('b', 2, null), stor('c', 3, 10)])]),
    ];
    const [group] = orderSummaryRows({ rooms }, fabrics, pleatTypes);

    expect(group.subtotal).toBe(1030);
    const [first, second, third] = group.rows;
    expect(first).toMatchObject({
      layerType: 'tul',
      fabricName: 'Taç – Gold – V2',
      pleatName: null,
      quantity: 10,
      unit: 'mt',
      unitPrice: 100,
      total: 1000,
    });
    expect(second).toMatchObject({ layerType: 'guneslik', fabricName: null, unit: 'mt', unitPrice: null, total: null });
    expect(third).toMatchObject({ layerType: 'stor', unit: 'm2', total: 30 });
  });

  it('pile adı seçili pile türünden gelir', () => {
    const layer = { ...tul('a', 1, 1), pricing: priced(1, 1, { pleatTypeId: 'p1' }) };
    const [group] = orderSummaryRows({ rooms: [room('r1', 'S', [win('w', [layer])])] }, [], pleatTypes);
    expect(group.rows[0].pleatName).toBe("3'lü");
  });

  it('oda ara toplamlarının toplamı Liste Toplamı ile aynı', () => {
    const rooms = [
      room('r1', 'A', [win('w1', [tul('a', 2, 100), guneslik('b', null, 1)])]),
      room('r2', 'B', [win('w2', [stor('c', 3, 10)])]),
    ];
    const groups = orderSummaryRows({ rooms }, [], []);
    expect(groups.reduce((sum, group) => sum + group.subtotal, 0)).toBe(orderMoney(order({ rooms })).listTotal);
  });
});

describe('deliveryDateToPickerValue', () => {
  it('saklanan günü yerel Date olarak verir ve geri çevrilince aynı gün (saat dilimi kaymaz)', () => {
    const date = deliveryDateToPickerValue('2026-03-01');
    expect(date).not.toBeNull();
    expect(date!.getFullYear()).toBe(2026);
    expect(date!.getMonth()).toBe(2);
    expect(date!.getDate()).toBe(1);
    expect(deliveryDateFromPicker(date!)).toBe('2026-03-01');
  });

  it('null, bozuk biçim ve olmayan gün null döner', () => {
    expect(deliveryDateToPickerValue(null)).toBeNull();
    expect(deliveryDateToPickerValue('01.03.2026')).toBeNull();
    expect(deliveryDateToPickerValue('2026-02-31')).toBeNull();
  });
});

describe('orderWarningText: Ö5 şerit metni', () => {
  /** Yükseklikleri dolu pencere: eksik ölçü yalnız verilen genişlik parçasından gelir. */
  function measured(id: string, layers: ProductLayer[], missingWidth = false): Window {
    return {
      ...win(id, layers),
      widthSegments: missingWidth ? [{ id: `${id}s`, sortIndex: 0, kind: 'glass', width: null, note: null }] : [],
      leftHeight: 200,
      rightHeight: 200,
    };
  }

  it('eksik yoksa null', () => {
    const rooms = [room('r1', 'Salon', [measured('w1', [tul('a', 1, 100)])])];
    expect(orderWarningText(order({ rooms }))).toBeNull();
  });

  it('yalnız eksik fiyat: ürün satırı + aksesuar kalemi birlikte sayılır', () => {
    const items: OrderItem[] = [{ id: 'i1', name: 'Korniş', quantity: 3, unit: 'mt', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null }];
    const rooms = [room('r1', 'Salon', [measured('w1', [tul('a', null, 5), tul('b', 1, 5)])])];
    expect(orderWarningText(order({ rooms, items }))).toBe('2 satırın fiyatı eksik');
  });

  it('ikisi de varsa tek şeritte " · " ile; ölçü sayısı bütün odalardan toplanır', () => {
    const rooms = [
      room('r1', 'A', [measured('w1', [], true), measured('w2', [tul('a', null, 5)])]),
      room('r2', 'B', [measured('w3', [], true)]),
    ];
    expect(orderWarningText(order({ rooms }))).toBe('2 ölçü eksik · 1 satırın fiyatı eksik');
  });
});

describe('summarySubtitle', () => {
  it('müşteri · oda · pencere', () => {
    const rooms = [room('r1', 'A', [win('w1', []), win('w2', [])]), room('r2', 'B', [win('w3', [])])];
    expect(summarySubtitle('Test', order({ rooms }))).toBe('Test · 2 oda · 3 pencere');
    expect(summarySubtitle(null, order())).toBe('0 oda · 0 pencere');
  });
});

describe('buildOrderItemInput', () => {
  const base = { name: ' Korniş ', unit: 'mt' as const, quantityText: '18', priceText: '250,5' };

  it('adı kırpar, virgüllü sayıyı parseNum ile okur', () => {
    expect(buildOrderItemInput(base)).toEqual({
      ok: true,
      input: { name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250.5 },
    });
  });

  it('boş miktar/fiyat null olur (0 değil)', () => {
    expect(buildOrderItemInput({ ...base, quantityText: '', priceText: '  ' })).toEqual({
      ok: true,
      input: { name: 'Korniş', quantity: null, unit: 'mt', unitPrice: null },
    });
  });

  it('boş ad ya da ayrıştırılamayan sayı geçersiz', () => {
    expect(buildOrderItemInput({ ...base, name: '  ' }).ok).toBe(false);
    expect(buildOrderItemInput({ ...base, quantityText: '1e3' }).ok).toBe(false);
    expect(buildOrderItemInput({ ...base, priceText: 'abc' }).ok).toBe(false);
  });
});

describe('çift tül ve rustik (Teslim Revize B)', () => {
  it('iki tül ayrı fiyatlanır; liste toplamı ikisinin toplamı', () => {
    const rooms = [room('r1', 'Salon', [win('w1', [tul('t1', 2, 100), tul('t2', 3, 50)])])];
    const groups = orderSummaryRows(order({ rooms }), [], []);
    expect(groups[0].rows.map((row) => row.label)).toEqual(['Tül 1', 'Tül 2']);
    expect(groups[0].rows.map((row) => row.total)).toEqual([200, 150]);
    expect(orderMoney(order({ rooms })).listTotal).toBe(350);
  });

  it('rustik satırı: etiket Rustik · perde seçilmemiş, birim mt, tutar miktar × birim fiyat', () => {
    const rustik: ProductLayer = { ...createRustik(), pricing: priced(7, 2850) };
    const groups = orderSummaryRows(order({ rooms: [room('r1', 'Salon', [win('w1', [rustik])])] }), [], []);
    expect(groups[0].rows[0]).toMatchObject({ label: 'Rustik · perde seçilmemiş', layerType: 'rustik', unit: 'mt', total: 19950 });
  });

  it('H4: adet rustik satırı birimi adet, miktar "2 adet", tutar 900', () => {
    const rustik: ProductLayer = { ...createRustik(), pricing: { ...priced(2, 450), unit: 'adet' } };
    const groups = orderSummaryRows(order({ rooms: [room('r1', 'Salon', [win('w1', [rustik])])] }), [], []);
    expect(groups[0].rows[0]).toMatchObject({ unit: 'adet', quantity: 2, total: 900 });
  });
});

describe('orderDateFromDay (Teslim J4)', () => {
  it('yerel öğlen 12:00 yazar; orderDay aynı günü geri verir (gün sınırlarında kaymaz)', () => {
    for (const day of ['2026-01-01', '2026-10-12', '2026-12-31', '2026-03-29']) {
      const stored = orderDateFromDay(day)!;
      expect(new Date(stored).getHours()).toBe(12);
      expect(orderDay(stored)).toBe(day);
    }
  });

  it('bozuk gün null', () => {
    expect(orderDateFromDay('bozuk')).toBeNull();
    expect(orderDateFromDay('2026-02-31')).toBeNull();
  });
});

describe('orderMoney: iskonto aksesuarı kapsıyor (Teslim J5)', () => {
  const items: OrderItem[] = [
    { id: 'i1', name: 'Korniş', quantity: 18, unit: 'mt', unitPrice: 250, supplyStatus: 'not_ordered', supplyOrderedAt: null },
    { id: 'i2', name: 'Halka', quantity: 10, unit: 'adet', unitPrice: 0, supplyStatus: 'not_ordered', supplyOrderedAt: null }, // hediye
    { id: 'i3', name: 'Bilinmeyen', quantity: 3, unit: 'mt', unitPrice: null, supplyStatus: 'not_ordered', supplyOrderedAt: null }, // fiyatı eksik
  ];

  it('true: taban liste + aksesuar; yüzde tabana uygulanır; Genel Toplam = Anlaşılan', () => {
    const money = orderMoney(order({ rooms: listOf(10000), items, discountPercent: 10, discountIncludesItems: true, deposit: 1000 }));
    expect(money.listTotal).toBe(10000);
    expect(money.accessories).toBe(4500);
    expect(money.discount).toBe(1450);
    expect(money.agreed).toBe(13050);
    expect(money.grandTotal).toBe(13050);
    expect(money.remaining).toBe(12050);
    expect(money.missingItemPriceCount).toBe(1); // fiyatı eksik kalem toplama girmez
  });

  it('false: bugünkü hesap, aynı girdiyle iskonto yalnız listeye', () => {
    const money = orderMoney(order({ rooms: listOf(10000), items, discountPercent: 10, discountIncludesItems: false, deposit: 1000 }));
    expect(money.discount).toBe(1000);
    expect(money.agreed).toBe(9000);
    expect(money.grandTotal).toBe(13500);
    expect(money.remaining).toBe(12500);
  });

  it('true: TL iskonto (eski) tabandan düşer', () => {
    const money = orderMoney(order({ rooms: listOf(10000), items, discount: 500, discountIncludesItems: true }));
    expect(money.agreed).toBe(14000);
    expect(money.grandTotal).toBe(14000);
  });

  it('satır sırası: true "Anlaşılan Tutar" yok, false bugünkü sıra', () => {
    const on = order({ rooms: listOf(1000), items, discountPercent: 10, discountIncludesItems: true });
    const off = order({ rooms: listOf(1000), items, discountPercent: 10, discountIncludesItems: false });
    expect(orderMoneyRows(on, orderMoney(on)).map((row) => [row.key, row.label])).toEqual([
      ['listTotal', 'Liste Toplamı'],
      ['accessories', 'Aksesuar'],
      ['discount', 'İskonto %10'],
      ['grandTotal', 'Genel Toplam'],
      ['deposit', 'Alınan Kapora'],
      ['remaining', 'Kalan'],
    ]);
    expect(orderMoneyRows(off, orderMoney(off)).map((row) => row.key)).toEqual([
      'listTotal',
      'discount',
      'agreed',
      'accessories',
      'grandTotal',
      'deposit',
      'remaining',
    ]);
    expect(orderMoneyRows(off, orderMoney(off)).find((row) => row.key === 'accessories')!.label).toBe('Aksesuar (iskonto dışı)');
  });

  it('Revize Q4: aksesuar etiketi: yeni, eski iskontosuz, eski tutar iskontolu, eski yüzde iskontolu; tutarlar değişmez', () => {
    const cases = [
      { o: order({ rooms: listOf(1000), items, discountIncludesItems: true }), label: 'Aksesuar' },
      { o: order({ rooms: listOf(1000), items, discountIncludesItems: false }), label: 'Aksesuar' },
      { o: order({ rooms: listOf(1000), items, discount: 100, discountIncludesItems: false }), label: 'Aksesuar (iskonto dışı)' },
      { o: order({ rooms: listOf(1000), items, discountPercent: 10, discountIncludesItems: false }), label: 'Aksesuar (iskonto dışı)' },
      { o: order({ rooms: listOf(1000), items, discountDivisor: 1.2, discountIncludesItems: false }), label: 'Aksesuar (iskonto dışı)' },
    ];
    for (const { o, label } of cases) {
      expect(accessoriesLabel(o)).toBe(label);
      const money = orderMoney(o);
      const row = orderMoneyRows(o, money).find((candidate) => candidate.key === 'accessories')!;
      expect(row.label).toBe(label);
      expect(row.value).toBe(formatMoney(money.accessories));
    }
    const plain = cases[1].o;
    expect(orderMoney(plain).accessories).toBe(orderMoney(order({ rooms: listOf(1000), items, discount: 100, discountIncludesItems: false })).accessories);
  });
});

describe('MoneyRow.sign (Teslim Revize AO1/5)', () => {
  const items = [{ id: 'i1', name: 'Korniş', quantity: 1, unit: 'adet' as const, unitPrice: 500, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null }];
  const signs = (o: Order) => orderMoneyRows(o, orderMoney(o)).map((row) => [row.key, row.sign]);

  it('yeni sipariş (iskonto aksesuarı kapsar): + − = − =', () => {
    expect(signs(order({ rooms: listOf(1000), items, discountIncludesItems: true }))).toEqual([
      ['listTotal', ''],
      ['accessories', '+'],
      ['discount', '−'],
      ['grandTotal', '='],
      ['deposit', '−'],
      ['remaining', '='],
    ]);
  });

  it('eski sipariş: iskonto, anlaşılan =, aksesuar +, genel toplam =', () => {
    expect(signs(order({ rooms: listOf(1000), items, discountIncludesItems: false }))).toEqual([
      ['listTotal', ''],
      ['discount', '−'],
      ['agreed', '='],
      ['accessories', '+'],
      ['grandTotal', '='],
      ['deposit', '−'],
      ['remaining', '='],
    ]);
  });

  it('iskonto değerinde eksi tekrarlanmaz (işaret sütunda); eski gösterim yardımcısı eksili kalır', () => {
    const o = order({ rooms: listOf(1000), discountPercent: 10 });
    const row = orderMoneyRows(o, orderMoney(o)).find((candidate) => candidate.key === 'discount')!;
    expect(row.value).toBe('100 TL');
    expect(row.sign).toBe('−');
    expect(discountDisplay(o, orderMoney(o)).value).toBe('−100 TL');
  });
});

describe('katman grubu (Teslim Revize AO3/18)', () => {
  const addon = (id: string, name: string, quantity: number | null, unitPrice: number | null, source: 'manual' | 'variant' = 'manual') => ({
    id, name, unit: 'adet' as const, quantity, unitPrice, source, supplyStatus: 'not_ordered' as const, supplyOrderedAt: null,
  });
  const withAddons = (layer: ProductLayer, addons: ProductLayer['addons'], included = true): ProductLayer => ({ ...layer, addons, included }) as ProductLayer;

  it('ek kalemli perdede alt toplam (layerTotal) var, ek kalemsizde yok; oda subtotal değişmez', () => {
    const o = order({
      rooms: [
        room('r1', 'Salon', [
          win('w1', [withAddons(stor('l1', 5, 950), [addon('a1', 'Fark', 5, 1250, 'variant'), addon('a2', 'Montaj', 1, 500)]), stor('l2', 2, 100)]),
        ]),
      ],
    });
    const [group] = orderSummaryRows(o, [], []);
    expect(group.layers).toHaveLength(2);
    expect(group.layers[0].subtotal).toBe(11500);
    expect(group.layers[0].label).toBe('Stor 1');
    expect(group.layers[0].base.addonId).toBeNull();
    expect(group.layers[0].addons.map((row) => row.fabricName)).toEqual(['Fark', 'Montaj']);
    expect(group.layers[1].subtotal).toBeNull();
    expect(group.layers[1].addons).toEqual([]);
    expect(group.rows).toHaveLength(4);
    expect(group.subtotal).toBe(11700);
  });

  it('sayılmayan ek kalem satırı total null; alt toplama girmez', () => {
    const o = order({ rooms: [room('r1', 'Salon', [win('w1', [withAddons(stor('l1', 5, 950), [addon('a1', 'Motor', null, 800)])])])] });
    const [group] = orderSummaryRows(o, [], []);
    expect(group.layers[0].addons[0].total).toBeNull();
    expect(group.layers[0].subtotal).toBe(4750);
  });

  it('dahil değil kartı da gruplu; etiket Oda · etiket', () => {
    const o = order({ rooms: [room('r1', 'Salon', [win('w1', [withAddons(stor('l1', 5, 950), [addon('a1', 'Montaj', 1, 500)], false)])])] });
    const groups = orderSummaryNotIncludedGroups(o, [], []);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe('Salon · Stor 1');
    expect(groups[0].base.roomName).toBe('Salon');
    expect(groups[0].addons[0].roomName).toBe('Salon');
    expect(groups[0].subtotal).toBe(5250);
    expect(orderSummaryRows(o, [], [])).toEqual([]);
  });
});
