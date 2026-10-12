import {
  activeOrders,
  formatOrderDate,
  measurementRouteDecision,
  measurementSubtitle,
  mostRecentOrderDate,
  nextOrderNumber,
  orderBadgeLabel,
  orderStatusLabel,
  orderSummary,
  type Order,
} from './order';
import { createFon, createGuneslik, createMechanical, createTul } from './product';
import type { ProductLayer, ProductType, Room, Window } from './types';

/** Test yardımcısı: verilen tipte, ölçüsüz bir katman. */
function makeLayer(type: ProductType): ProductLayer {
  if (type === 'tul') return createTul();
  if (type === 'fon') return createFon('left');
  if (type === 'guneslik') return createGuneslik();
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
      deposit: null,
      lockedAt: null,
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

describe('orderStatusLabel', () => {
  it('draft için "Taslak" döner', () => {
    expect(orderStatusLabel('draft')).toBe('Taslak');
  });

  it('measuring için "Ölçü alınıyor" döner', () => {
    expect(orderStatusLabel('measuring')).toBe('Ölçü alınıyor');
  });
});

describe('orderBadgeLabel (Sipariş Kilit L-e)', () => {
  it('açık siparişte bugünkü metin: draft Taslak, measuring Ölçü alınıyor', () => {
    expect(orderBadgeLabel({ status: 'draft', lockedAt: null })).toBe('Taslak');
    expect(orderBadgeLabel({ status: 'measuring', lockedAt: null })).toBe('Ölçü alınıyor');
  });

  it('kilitli siparişte durumdan bağımsız "Tamamlandı"', () => {
    const lockedAt = '2026-10-12T10:00:00.000Z';
    expect(orderBadgeLabel({ status: 'draft', lockedAt })).toBe('Tamamlandı');
    expect(orderBadgeLabel({ status: 'measuring', lockedAt })).toBe('Tamamlandı');
  });
});

describe('measurementSubtitle (üst çubuk alt satırı)', () => {
  const base = { number: 6, status: 'measuring' as const, lockedAt: null } as Order;
  const locked = { ...base, lockedAt: '2026-10-12T10:00:00.000Z' } as Order;

  it('açık sipariş: durum metni + oda adı', () => {
    expect(measurementSubtitle(base, 'Oda 1')).toBe('Sipariş #6 · Ölçü alınıyor · Oda 1');
    expect(measurementSubtitle(base, null)).toBe('Sipariş #6 · Ölçü alınıyor');
  });

  it('kilitli sipariş: rozetle aynı "Tamamlandı"', () => {
    expect(measurementSubtitle(locked, 'Oda 1')).toBe('Sipariş #6 · Tamamlandı · Oda 1');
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
    deposit: null,
    lockedAt: null,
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
