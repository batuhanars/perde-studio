import {
  activeOrders,
  customerOrderSequence,
  formatOrderDate,
  measurementRouteDecision,
  measurementSubtitle,
  mostRecentOrderDate,
  nextOrderNumber,
  orderBadge,
  orderStatsByCustomer,
  orderSummary,
  type Order,
} from './order';
import { createFon, createGuneslik, createMechanical, createRustik, createTul, createWallpaper } from './product';
import type { ProductLayer, ProductType, Room, Window } from './types';

/** Test yardımcısı: verilen tipte, ölçüsüz bir katman. */
function makeLayer(type: ProductType): ProductLayer {
  if (type === 'tul') return createTul();
  if (type === 'fon') return createFon('left');
  if (type === 'guneslik') return createGuneslik();
  if (type === 'rustik') return createRustik();
  if (type === 'duvar_kagidi') return createWallpaper();
  return createMechanical(type);
}

/** Test yardımcısı: yalnız `orderSummary`in ihtiyaç duyduğu alanları taşıyan minimal bir pencere. */
function makeWindow(productTypes: ProductType[]): Window {
  return {
    id: `win-${Math.random()}`,
    sortIndex: 0,
    widthSegments: [],
    leftHeight: null,
    rightHeight: null,
    productLayers: productTypes.map((type) => makeLayer(type)),
    canvasPosition: { x: 0, y: 0 },
    note: null,
  };
}

/** Test yardımcısı: yalnız `windows` alanı dolu bir oda. */
function makeRoom(windows: Window[]): Room {
  return { id: `room-${Math.random()}`, sortIndex: 0, name: 'Oda 1', windows };
}

describe('nextOrderNumber', () => {
  it('boş listede 1 döner', () => {
    expect(nextOrderNumber([])).toBe(1);
  });

  it('tek siparişte bir fazlasını döner', () => {
    expect(nextOrderNumber([{ number: 5 }])).toBe(6);
    // Teslim D-b: silinmişler dahil görülen en büyük numara tabandır.
    expect(nextOrderNumber([{ number: 1 }, { number: 2 }], 3)).toBe(4);
    expect(nextOrderNumber([{ number: 9 }], 3)).toBe(10);
    expect(nextOrderNumber([], 0)).toBe(1);
  });

  it('en büyük numarayı esas alır, dizi sırasını değil', () => {
    expect(nextOrderNumber([{ number: 2 }, { number: 7 }, { number: 4 }])).toBe(8);
  });

  it('araya silinmiş numara varsa boşluğu doldurmaz — en büyük + 1 kalır', () => {
    // Sipariş 1, 2, 3 oluşturuldu; 2 silindi. Kalan [1, 3]. Sayıya göre
    // türetilseydi ("2 sipariş var" → +1) "3" üretilir, mevcut "3" ile
    // çakışırdı — Oda N'deki hatanın aynısı (measurementStore.nextRoomName).
    expect(nextOrderNumber([{ number: 1 }, { number: 3 }])).toBe(4);
  });
});

/** Tip sözleşmesi derleme zamanında sınanır — `Order` tek tip, `rooms` her zaman var (Ölçü Modeli v2, §4). */
describe('Order tipi', () => {
  it('boş F1-4 alanlarıyla ve boş oda listesiyle kurulabilir', () => {
    const order: Order = {
      id: 'order-1',
      customerId: 'customer-1',
      number: 1,
      status: 'draft',
      orderDate: new Date().toISOString(),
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
    };

    expect(order.deliveryDate).toBeNull();
    expect(order.modelNo).toBeNull();
    expect(order.note).toBeNull();
    expect(order.rooms).toEqual([]);
  });
});

describe('formatOrderDate', () => {
  it('GG.AA.YYYY biçiminde döner, tek haneli gün/ay sıfırla doldurulur', () => {
    // 'Z' YOK — yerel saat olarak ayrıştırılır, test TZ'den bağımsız kalır.
    expect(formatOrderDate('2026-01-05T09:00:00')).toBe('05.01.2026');
  });

  it('çift haneli gün/ay olduğunda da doğru biçimlenir', () => {
    expect(formatOrderDate('2026-09-16T14:30:00')).toBe('16.09.2026');
  });
});

describe('mostRecentOrderDate', () => {
  it('sipariş yoksa null döner', () => {
    expect(mostRecentOrderDate([])).toBeNull();
  });

  it('tek siparişte onun tarihini döner', () => {
    expect(mostRecentOrderDate([{ orderDate: '2026-09-10T10:00:00Z' }])).toBe('2026-09-10T10:00:00Z');
  });

  it('birden fazla siparişte EN SONuncu (büyük) tarihi döner, dizi sırasını değil', () => {
    expect(
      mostRecentOrderDate([
        { orderDate: '2026-09-10T10:00:00Z' },
        { orderDate: '2026-09-16T10:00:00Z' },
        { orderDate: '2026-09-12T10:00:00Z' },
      ])
    ).toBe('2026-09-16T10:00:00Z');
  });
});

describe('orderBadge (Rozet Rail R1)', () => {
  const emptyRoom = (windows: Window[]): Room => ({ id: 'r', name: 'Oda', sortIndex: 0, windows } as unknown as Room);
  const win = (leftHeight: number | null): Window =>
    ({ id: 'w', widthSegments: [], leftHeight, rightHeight: 250, productLayers: [] } as unknown as Window);
  const complete = [emptyRoom([win(250)])];
  const incomplete = [emptyRoom([win(null)])];
  const lockedAt = '2026-10-12T10:00:00.000Z';

  it('draft: Taslak (gri)', () => {
    expect(orderBadge({ status: 'draft', lockedAt: null, cancelledAt: null, completedAt: null, rooms: complete })).toEqual({ label: 'Taslak', tone: 'draft' });
  });

  it('measuring ve eksik yok: Ölçü alınıyor', () => {
    expect(orderBadge({ status: 'measuring', lockedAt: null, cancelledAt: null, completedAt: null, rooms: complete })).toEqual({
      label: 'Ölçü alınıyor',
      tone: 'measuring',
    });
  });

  it('kilitsiz ve eksik ölçü var: Eksik ölçü var (durumdan bağımsız)', () => {
    expect(orderBadge({ status: 'measuring', lockedAt: null, cancelledAt: null, completedAt: null, rooms: incomplete })).toEqual({
      label: 'Eksik ölçü var',
      tone: 'missing',
    });
    expect(orderBadge({ status: 'draft', lockedAt: null, cancelledAt: null, completedAt: null, rooms: incomplete }).tone).toBe('missing');
  });

  it('kilitli her durumda Onaylandı, eksik ölçü olsa bile', () => {
    expect(orderBadge({ status: 'draft', lockedAt, completedAt: null, rooms: complete })).toEqual({ label: 'Onaylandı', tone: 'approved' });
    expect(orderBadge({ status: 'measuring', lockedAt, completedAt: null, rooms: incomplete }).label).toBe('Onaylandı');
  });

  it('tamamlanmış: Tamamlandı', () => {
    expect(orderBadge({ status: 'measuring', lockedAt, completedAt: lockedAt, rooms: incomplete })).toEqual({ label: 'Tamamlandı', tone: 'completed' });
  });

  it('fiyat eksikliği rozeti etkilemez', () => {
    const priced = [
      emptyRoom([
        {
          ...win(250),
          productLayers: [{ type: 'tul', pricing: { quantity: null, unitPrice: null } }],
        } as unknown as Window,
      ]),
    ];
    expect(orderBadge({ status: 'measuring', lockedAt: null, cancelledAt: null, completedAt: null, rooms: priced }).tone).toBe('measuring');
  });
});

describe('measurementSubtitle (üst çubuk alt satırı)', () => {
  const base = { number: 6, status: 'measuring' as const, lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, rooms: [] } as unknown as Order;
  const locked = { ...base, lockedAt: '2026-10-12T10:00:00.000Z' } as Order;

  it('açık sipariş: durum metni + oda adı', () => {
    expect(measurementSubtitle(base, 'Oda 1')).toBe('İş #6 · Ölçü alınıyor · Oda 1');
    expect(measurementSubtitle(base, null)).toBe('İş #6 · Ölçü alınıyor');
  });

  it('kilitli sipariş: rozetle aynı "Onaylandı"', () => {
    expect(measurementSubtitle(locked, 'Oda 1')).toBe('İş #6 · Onaylandı · Oda 1');
  });

  it('eksik ölçülü açık sipariş: rozetle aynı "Eksik ölçü var"', () => {
    const room = { windows: [{ widthSegments: [], leftHeight: null, rightHeight: 250, productLayers: [] }] };
    const missingOrder = { ...base, rooms: [room] } as unknown as Order;
    expect(measurementSubtitle(missingOrder, 'Oda 1')).toBe('İş #6 · Eksik ölçü var · Oda 1');
  });

  it('sipariş yoksa "Ölçü alınıyor"', () => {
    expect(measurementSubtitle(null, null)).toBe('Ölçü alınıyor');
  });
});

describe('orderSummary', () => {
  it('hiç oda yoksa "—" döner', () => {
    expect(orderSummary({ rooms: [] })).toBe('—');
  });

  it('oda var ama hiç pencere yoksa "—" döner', () => {
    expect(orderSummary({ rooms: [makeRoom([])] })).toBe('—');
  });

  it('pencere var ama hiç ürün katmanı yoksa yalnız pencere sayısı basılır', () => {
    expect(orderSummary({ rooms: [makeRoom([makeWindow([]), makeWindow([])])] })).toBe(
      '2 pencere'
    );
  });

  it('tek tip, tek pencere', () => {
    expect(orderSummary({ rooms: [makeRoom([makeWindow(['tul'])])] })).toBe('Tül · 1 pencere');
  });

  it('çok tip, çok pencere — sıra ProductType bildirim sırası (alfabetik değil)', () => {
    // Bildirim sırası: tul, fon, stor, jaluzi, plise. Burada pencerelere
    // ekleme sırası TERSTEN (plise önce, tul sonra) ama özette hâlâ
    // bildirim sırasında çıkmalı.
    const order = {
      rooms: [
        makeRoom([makeWindow(['plise']), makeWindow(['tul', 'jaluzi'])]),
        makeRoom([makeWindow([])]),
      ],
    };
    expect(orderSummary(order)).toBe('Tül, Jaluzi, Plise · 3 pencere');
  });

  it('aynı tip birden fazla pencerede geçse bile TEKİL listelenir', () => {
    const order = { rooms: [makeRoom([makeWindow(['tul']), makeWindow(['tul'])])] };
    expect(orderSummary(order)).toBe('Tül · 2 pencere');
  });
});

describe('activeOrders', () => {
  const base: Order = {
    id: 'o',
    customerId: 'c',
    number: 1,
    status: 'draft',
    orderDate: '2026-10-01T00:00:00.000Z',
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
  };

  it('arşivli siparişleri süzer, sırayı korur', () => {
    const a = { ...base, id: 'a' };
    const b = { ...base, id: 'b', archivedAt: '2026-10-02T00:00:00.000Z' };
    const c = { ...base, id: 'c' };
    expect(activeOrders([a, b, c])).toEqual([a, c]);
  });

  it('nextOrderNumber arşivlileri de sayar (numara tekrar kullanılmaz)', () => {
    const archived = { ...base, number: 7, archivedAt: '2026-10-02T00:00:00.000Z' };
    expect(nextOrderNumber([base, archived])).toBe(8);
  });
});

describe('measurementRouteDecision', () => {
  const orders = [
    { id: 'a', archivedAt: null },
    { id: 'b', archivedAt: '2026-10-02T00:00:00.000Z' },
  ];

  it('aktif sipariş: open', () => {
    expect(measurementRouteDecision(orders, 'a')).toBe('open');
  });

  it('olmayan id ya da id yok: missing', () => {
    expect(measurementRouteDecision(orders, 'x')).toBe('missing');
    expect(measurementRouteDecision(orders, undefined)).toBe('missing');
  });

  it('arşivli sipariş: archived', () => {
    expect(measurementRouteDecision(orders, 'b')).toBe('archived');
  });
});

describe('orderStatsByCustomer (Arama Hızı H2-d)', () => {
  const orders = [
    { customerId: 'a', orderDate: '2026-09-10T10:00:00Z', archivedAt: null },
    { customerId: 'b', orderDate: '2026-09-01T10:00:00Z', archivedAt: '2026-10-01T00:00:00Z' },
    { customerId: 'a', orderDate: '2026-09-16T10:00:00Z', archivedAt: '2026-10-01T00:00:00Z' },
    { customerId: 'a', orderDate: '2026-09-12T10:00:00Z', archivedAt: null },
  ];

  it('müşteri başına sayı ve en son tarih (dizi sırasından bağımsız)', () => {
    const stats = orderStatsByCustomer(orders);
    expect(stats.get('a')).toEqual({ orderCount: 3, lastOrderDate: '2026-09-16T10:00:00Z' });
    expect(stats.get('b')).toEqual({ orderCount: 1, lastOrderDate: '2026-09-01T10:00:00Z' });
    expect(stats.get('yok')).toBeUndefined();
  });

  it('aktif görünüm: yalnız aktif siparişler verilince arşivli sayılmaz', () => {
    const stats = orderStatsByCustomer(activeOrders(orders));
    expect(stats.get('a')).toEqual({ orderCount: 2, lastOrderDate: '2026-09-12T10:00:00Z' });
    expect(stats.get('b')).toBeUndefined();
  });

  it('mostRecentOrderDate ve filter ile aynı sonuç', () => {
    const stats = orderStatsByCustomer(orders);
    for (const id of ['a', 'b']) {
      const own = orders.filter((order) => order.customerId === id);
      expect(stats.get(id)).toEqual({ orderCount: own.length, lastOrderDate: mostRecentOrderDate(own) });
    }
  });

  it('arşiv görünümü: tüm siparişler sayılır', () => {
    expect(orderStatsByCustomer(orders).get('a')?.orderCount).toBe(3);
  });
});

describe('customerOrderSequence (Revize Q3)', () => {
  const o = (id: string, customerId: string, number: number) => ({ id, customerId, number });
  it('tek sipariş 1; üç siparişte 1-2-3; arşivli ve başka müşteri etkilemez', () => {
    expect(customerOrderSequence([o('a', 'c1', 5)], o('a', 'c1', 5))).toBe(1);
    const orders = [o('a', 'c1', 3), o('x', 'c2', 4), o('b', 'c1', 7), o('c', 'c1', 9)];
    expect(orders.filter((order) => order.customerId === 'c1').map((order) => customerOrderSequence(orders, order))).toEqual([1, 2, 3]);
    expect(customerOrderSequence(orders, orders[1])).toBe(1);
  });
  it('arşivli sipariş de sayılır', () => {
    const archived = { ...o('a', 'c1', 3), archivedAt: '2026-01-01T00:00:00.000Z' };
    const orders = [archived, o('b', 'c1', 8)];
    expect(customerOrderSequence(orders, orders[1])).toBe(2);
  });
});
