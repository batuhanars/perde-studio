import {
  buildFabricLabelMap,
  compareOrdersNewestFirst,
  formatDateRangeLabel,
  isOrderInRange,
  matchOrderLevel,
  normalizeDateRange,
  orderMatchText,
  searchArchive,
  type ArchiveSearchInput,
} from './archiveSearch';
import type { Customer } from './customer';
import { matchesCustomerSearch } from './customer';
import type { Order } from './order';
import { orderDateFromDay } from './orderSummary';
import type { ProductLayer, Room, Window } from './types';

const NOW = new Date(2026, 9, 13, 12, 0, 0);

function layer(id: string, type: 'tul' | 'guneslik' | 'fon', fabricId: string | null = null): ProductLayer {
  const pricing = { fabricId, pleatTypeId: null, quantity: null, quantityManual: false, unitPrice: null };
  if (type === 'fon') return { id, type, width: null, height: null, pricing, note: null, included: true, side: 'left' } as ProductLayer;
  return { id, type, width: null, height: null, pricing, note: null, included: true } as ProductLayer;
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

function room(id: string, name: string, layers: ProductLayer[] = []): Room {
  return { id, sortIndex: 0, name, windows: layers.length === 0 ? [] : [win(`${id}w`, layers)] };
}

function customer(id: string, name: string, phone: string | null, extra: Partial<Customer> = {}): Customer {
  return { id, name, phone, address: 'x', createdAt: new Date(2026, 9, 1).toISOString(), archivedAt: null, ...extra };
}

function order(id: string, customerId: string, number: number, orderDate: Date, rooms: Room[] = [], extra: Partial<Order> = {}): Order {
  return {
    id,
    customerId,
    number,
    status: 'measuring',
    orderDate: orderDate.toISOString(),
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
    rooms,
    ...extra,
  };
}

const fabrics = [
  { id: 'f1', brand: 'Taç', model: 'Gold', color: 'V2' },
  { id: 'f2', brand: 'İpek', model: 'Eski', color: null },
];
const fabricLabels = buildFabricLabelMap(fabrics);

describe('eşleşme (A-a)', () => {
  it('müşteri adı Türkçe duyarsız', () => {
    expect(matchesCustomerSearch({ name: 'Çetin Işık', phone: null }, 'cetin')).toBe(true);
    expect(matchesCustomerSearch({ name: 'Çetin Işık', phone: null }, 'IŞIK')).toBe(true);
    expect(matchesCustomerSearch({ name: 'Çetin Işık', phone: null }, 'kazim')).toBe(false);
  });

  it('telefon yalnız rakamlarla; harfli sorguda rakam kuralı yok', () => {
    const c = { name: 'Ali', phone: '05001234567' };
    expect(matchesCustomerSearch(c, '0500 123')).toBe(true);
    expect(matchesCustomerSearch(c, '500-123')).toBe(true);
    expect(matchesCustomerSearch({ name: 'Ali', phone: '0500 123 45 67' }, '5001234')).toBe(true);
    expect(matchesCustomerSearch(c, '999')).toBe(false);
    // "salon 1" harfli: telefondaki 1 rakamı eşleşme sayılmaz
    expect(matchesCustomerSearch(c, 'salon 1')).toBe(false);
    expect(matchesCustomerSearch({ name: 'Ali', phone: null }, '0532')).toBe(false);
  });

  it('sipariş no tam eşleşir: 142 numarası 142yi bulur, 1420yi bulmaz; diyezli de', () => {
    const o142 = order('a', 'c', 142, NOW);
    const o1420 = order('b', 'c', 1420, NOW);
    expect(matchOrderLevel(o142, '142', fabricLabels).matched).toBe(true);
    expect(matchOrderLevel(o142, '#142', fabricLabels).matched).toBe(true);
    expect(matchOrderLevel(o1420, '142', fabricLabels).matched).toBe(false);
    expect(matchOrderLevel(o1420, '#142', fabricLabels).matched).toBe(false);
  });

  it('oda adı, ürün tipi ve kumaş (arşivli kumaş dahil); notlar aranmaz', () => {
    const o = order(
      'a',
      'c',
      1,
      NOW,
      [room('r1', 'Salon 1', [layer('l1', 'tul', 'f2'), layer('l2', 'fon')]), room('r2', 'Yatak')],
      { note: 'gizli not' }
    );
    expect(matchOrderLevel(o, 'salon', fabricLabels).rooms.map((r) => r.id)).toEqual(['r1']);
    expect(matchOrderLevel(o, 'TUL', fabricLabels).rooms.map((r) => r.id)).toEqual(['r1']);
    expect(matchOrderLevel(o, 'ipek', fabricLabels).rooms.map((r) => r.id)).toEqual(['r1']);
    expect(matchOrderLevel(o, 'gizli', fabricLabels).matched).toBe(false);
    expect(matchOrderLevel(o, 'yatak', fabricLabels).rooms.map((r) => r.id)).toEqual(['r2']);
    expect(matchOrderLevel(o, '', fabricLabels).matched).toBe(false);
  });
});

describe('T.C. Kimlik No ve ödeme şartları aranmaz (Teslim Revize P2)', () => {
  it('sözleşme kaydındaki TC ve siparişin ödeme şartları arama dizininde yok', () => {
    const contract = {
      snapshot: {} as never,
      customerSignature: null,
      customerSignedAt: null,
      sellerSignature: null,
      sellerSignedAt: null,
      customerNationalId: '12345678901',
      reopenedAt: null,
    };
    const o = order('a', 'c', 7, NOW, [room('r1', 'Salon', [layer('l1', 'tul')])], { contract, paymentTerms: 'üç taksit' });
    expect(matchOrderLevel(o, '12345678901', fabricLabels).matched).toBe(false);
    expect(matchOrderLevel(o, '123456', fabricLabels).matched).toBe(false);
    expect(matchOrderLevel(o, 'taksit', fabricLabels).matched).toBe(false);
  });
});

describe('tarih aralığı (A-d)', () => {
  it('iki uç dahil, gün karşılaştırması (saat kaymaz)', () => {
    const range = { from: '2026-10-12', to: '2026-10-13' };
    expect(isOrderInRange(new Date(2026, 9, 12, 0, 0, 0).toISOString(), range)).toBe(true);
    expect(isOrderInRange(new Date(2026, 9, 13, 23, 59, 59).toISOString(), range)).toBe(true);
    expect(isOrderInRange(new Date(2026, 9, 11, 23, 59, 59).toISOString(), range)).toBe(false);
    expect(isOrderInRange(new Date(2026, 9, 14, 0, 0, 0).toISOString(), range)).toBe(false);
  });

  it('ters aralık düzelir', () => {
    expect(normalizeDateRange('2026-10-13', '2026-10-12')).toEqual({ from: '2026-10-12', to: '2026-10-13' });
    expect(normalizeDateRange('2026-10-12', '2026-10-12')).toEqual({ from: '2026-10-12', to: '2026-10-12' });
  });
});

const customers = [
  customer('c1', 'Kazım Salonlu', '05001234567'),
  customer('c2', 'Ayşe Yılmaz', '05550001122'),
  customer('c3', 'Arşivli Ali', '05001112233', { archivedAt: '2026-10-10T00:00:00.000Z' }),
];
const orders = [
  order('o1', 'c1', 1, new Date(2026, 9, 10, 9), [room('r1', 'Salon 1', [layer('a', 'tul', 'f1'), layer('b', 'fon')])]),
  order('o2', 'c2', 2, new Date(2026, 9, 12, 9), [room('r2', 'Salon', [layer('c', 'tul')]), room('r3', 'Mutfak', [layer('d', 'guneslik')])]),
  order('o3', 'c2', 3, new Date(2026, 9, 12, 18), [room('r4', 'Çocuk')]),
  order('o4', 'c3', 4, new Date(2026, 9, 5), [room('r5', 'Salon')], { archivedAt: '2026-10-10T00:00:00.000Z' }),
  order('o5', 'c2', 5, new Date(2026, 9, 6), [room('r6', 'Salon')], { archivedAt: '2026-10-08T00:00:00.000Z' }),
];

function run(partial: Partial<ArchiveSearchInput>) {
  return searchArchive({ customers, orders, fabricLabels, query: '', range: null, view: 'all', ...partial }, NOW);
}

describe('bölüm kuralı (A-b)', () => {
  it('boş sorgu: tam müşteri listesi, sipariş bölümü yok', () => {
    const r = run({});
    expect(r.showCustomers).toBe(true);
    expect(r.customers.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(r.showOrders).toBe(false);
    expect(r.orders).toEqual([]);
  });

  it('ad sorgusu: yalnız Müşteriler', () => {
    const r = run({ query: 'ayşe' });
    expect(r.customers.map((c) => c.id)).toEqual(['c2']);
    expect(r.showOrders).toBe(false);
  });

  it('salon sorgusu: Müşteriler (ad eşleşeni) + Siparişler (oda eşleşenler, arşivliler hariç)', () => {
    const r = run({ query: 'salon' });
    expect(r.customers.map((c) => c.id)).toEqual(['c1']);
    expect(r.showCustomers).toBe(true);
    expect(r.showOrders).toBe(true);
    expect(r.orders.map((o) => o.order.id)).toEqual(['o2', 'o1']);
  });

  it('Siparişler sonuç gösterirken eşleşen müşteri yoksa Müşteriler bölümü çizilmez (A2b)', () => {
    const r = run({ query: 'tul' });
    expect(r.customers).toEqual([]);
    expect(r.showCustomers).toBe(false);
    expect(r.showOrders).toBe(true);
    expect(r.orders.length).toBeGreaterThan(0);
    expect(r.isEmpty).toBe(false);
  });

  it('sipariş düzeyinde eşleşme yoksa Siparişler gizli; eşleşen müşteri yoksa 0', () => {
    expect(run({ query: 'kazım' }).showOrders).toBe(false);
    const none = run({ query: 'yokböyle' });
    expect(none.customers).toEqual([]);
    expect(none.showOrders).toBe(false);
    expect(none.isEmpty).toBe(true);
  });

  it('tarih aralığı: Müşteriler yok, Siparişler aralıktakiler', () => {
    const r = run({ range: { from: '2026-10-12', to: '2026-10-13' } });
    expect(r.showCustomers).toBe(false);
    expect(r.customers).toEqual([]);
    expect(r.showOrders).toBe(true);
    expect(r.orders.map((o) => o.order.id)).toEqual(['o3', 'o2']);
  });

  it('tarih + ad: o müşterinin aralıktaki siparişleri', () => {
    const r = run({ query: 'ayşe', range: { from: '2026-10-01', to: '2026-10-11' } });
    expect(r.orders).toEqual([]);
    const r2 = run({ query: 'ayşe', range: { from: '2026-10-01', to: '2026-10-31' } });
    expect(r2.orders.map((o) => o.order.id)).toEqual(['o3', 'o2']);
    expect(run({ query: 'kazım', range: { from: '2026-10-01', to: '2026-10-31' } }).orders.map((o) => o.order.id)).toEqual(['o1']);
  });

  it('Bu ay yalnız Müşteriler bölümünü süzer', () => {
    const old = [customer('c9', 'Eski', '1', { createdAt: new Date(2026, 7, 1).toISOString() }), ...customers];
    const r = searchArchive({ customers: old, orders, fabricLabels, query: '', range: null, view: 'thisMonth' }, NOW);
    expect(r.customers.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('telefon sorgusu müşteriyi bulur', () => {
    expect(run({ query: '0500 123' }).customers.map((c) => c.id)).toEqual(['c1']);
  });
});

describe('müşteri sırası (Teslim D-a, D-c)', () => {
  it('aktif görünümde en yeni müşteri üstte, aramada da aynı sıra', () => {
    const list = [
      customer('k1', 'Salih Bir', '1', { createdAt: '2026-10-01T10:00:00.000Z' }),
      customer('k2', 'Salih Iki', '2', { createdAt: '2026-10-03T10:00:00.000Z' }),
      customer('k3', 'Salih Uc', '3', { createdAt: '2026-10-02T10:00:00.000Z' }),
    ];
    const all = run({ customers: list, orders: [] });
    expect(all.customers.map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
    const found = run({ customers: list, orders: [], query: 'salih' });
    expect(found.customers.map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
  });

  it('arşiv görünümünde en son arşivlenen müşteri üstte', () => {
    const list = [
      customer('a1', 'Bir', '1', { archivedAt: '2026-10-05T00:00:00.000Z' }),
      customer('a2', 'Iki', '2', { archivedAt: '2026-10-09T00:00:00.000Z' }),
    ];
    const r = run({ view: 'archived', customers: list, orders: [] });
    expect(r.customers.map((c) => c.id)).toEqual(['a2', 'a1']);
  });
});

describe('sıralama (A-b)', () => {
  it('tarih yeniden eskiye, aynı gün numara büyükten küçüğe', () => {
    const same = [
      order('x1', 'c1', 7, new Date(2026, 9, 12, 8)),
      order('x2', 'c1', 9, new Date(2026, 9, 12, 7)),
      order('x3', 'c1', 8, new Date(2026, 9, 13, 1)),
      order('x4', 'c1', 1, new Date(2026, 9, 1)),
    ];
    const r = run({ orders: same, range: { from: '2026-10-01', to: '2026-10-31' } });
    expect(r.orders.map((o) => o.order.id)).toEqual(['x3', 'x2', 'x1', 'x4']);
  });
});

describe('arşiv görünümü (A-e)', () => {
  it('yalnız arşivliler: arşivli müşteri + aktif müşterinin arşivli siparişi', () => {
    const r = run({ view: 'archived' });
    expect(r.customers.map((c) => c.id)).toEqual(['c3']);
    // A2c: boş metin + tarih yok iken de arşivli siparişler listelenir (aktif müşterinin arşivli o5 dahil); D-c: en son arşivlenen (o4) üstte
    expect(r.showOrders).toBe(true);
    expect(r.orders.map((o) => o.order.id)).toEqual(['o4', 'o5']);
    expect(r.isEmpty).toBe(false);

    expect(run({ view: 'archived', customers: [], orders: [] }).isEmpty).toBe(true);

    const s = run({ view: 'archived', query: 'salon' });
    expect(s.orders.map((o) => o.order.id)).toEqual(['o4', 'o5']);
    expect(s.orders.find((o) => o.order.id === 'o5')!.customer!.id).toBe('c2');

    const t = run({ view: 'archived', range: { from: '2026-10-01', to: '2026-10-31' } });
    expect(t.orders.map((o) => o.order.id)).toEqual(['o4', 'o5']);
  });

  it('durum çipi: müşteri bütün işleriyle, iş satırı kendi durumuyla süzülür', () => {
    const at = '2026-10-10T00:00:00.000Z';
    const input = {
      view: 'archived' as const,
      customers: [customer('m1', 'Bir', '1', { archivedAt: at }), customer('m2', 'Iki', '2', { archivedAt: at }), customer('m3', 'Uc', '3')],
      orders: [
        order('biten', 'm1', 1, new Date(2026, 9, 5), [], { archivedAt: at, lockedAt: at, completedAt: at }),
        order('acik', 'm2', 2, new Date(2026, 9, 5), [], { archivedAt: at }),
        order('iptal', 'm3', 3, new Date(2026, 9, 5), [], { archivedAt: at, cancelledAt: at }),
        order('aktif', 'm3', 4, new Date(2026, 9, 6), [], { lockedAt: at, completedAt: at }),
      ],
    };
    const ids = (status: 'open' | 'completed' | 'cancelled') => {
      const r = run({ ...input, status });
      return [r.customers.map((c) => c.id), r.orders.map((o) => o.order.id)];
    };
    expect(ids('completed')).toEqual([['m1'], ['biten']]);
    expect(ids('open')).toEqual([['m2'], ['acik']]);
    expect(ids('cancelled')).toEqual([[], ['iptal']]);
  });
});

describe('eşleşme metni (A-c)', () => {
  it('oda: tipler; çok oda " · " ile; kumaş eşleşmesi', () => {
    const r1 = matchOrderLevel(orders[0], 'salon', fabricLabels);
    expect(orderMatchText(orders[0], r1.rooms)).toBe('Salon 1: Tül, Fon');

    const multi = order('m', 'c', 1, NOW, [
      room('a', 'Salon 1', [layer('1', 'tul'), layer('2', 'fon')]),
      room('b', 'Salon 2', [layer('3', 'guneslik')]),
      room('c', 'Mutfak', [layer('4', 'tul')]),
    ]);
    const r2 = matchOrderLevel(multi, 'salon', fabricLabels);
    expect(orderMatchText(multi, r2.rooms)).toBe('Salon 1: Tül, Fon · Salon 2: Güneşlik');

    const r3 = matchOrderLevel(orders[0], 'gold', fabricLabels);
    expect(orderMatchText(orders[0], r3.rooms)).toBe('Salon 1: Tül, Fon');
  });

  it('yalnız tarih / müşteri / no eşleşmesinde özet metni', () => {
    const r = run({ range: { from: '2026-10-01', to: '2026-10-31' } });
    expect(r.orders.find((o) => o.order.id === 'o1')!.matchText).toBe('Tül, Fon · 1 pencere');
    expect(r.orders.find((o) => o.order.id === 'o3')!.matchText).toBe('—');
    expect(run({ query: '#2' }).orders.map((o) => o.matchText)).toEqual(['Tül, Güneşlik · 2 pencere']);
  });
});

describe('tarih çipi metni (A-d)', () => {
  it('aynı yılda yılsız, farklı yılda yıllı', () => {
    expect(formatDateRangeLabel({ from: '2026-10-12', to: '2026-10-13' })).toBe('12.10 – 13.10');
    expect(formatDateRangeLabel({ from: '2025-12-30', to: '2026-01-02' })).toBe('30.12.2025 – 02.01.2026');
  });
});

describe('elle girilen sipariş tarihi sırayı izler (Teslim J4)', () => {
  it('numarası küçük sipariş tarihi ileri alınınca üste çıkar', () => {
    const older = { orderDate: orderDateFromDay('2026-10-20')!, number: 1 };
    const newer = { orderDate: orderDateFromDay('2026-10-10')!, number: 2 };
    expect(compareOrdersNewestFirst(older, newer)).toBeLessThan(0);
    expect(compareOrdersNewestFirst(newer, older)).toBeGreaterThan(0);
  });
});
