import type { Room, Window } from './types';
import {
  canOpenMeasurementScreen,
  formatOrderDate,
  mostRecentOrderDate,
  nextOrderNumber,
  orderStatusLabel,
  orderSummary,
  type Order,
} from './order';

/** Test yardımcısı: yalnız `orderSummary`in ihtiyaç duyduğu alanları taşıyan minimal bir pencere. */
function makeWindow(productTypes: Window['productLayers'][number]['type'][]): Window {
  return {
    id: `win-${Math.random()}`,
    sortIndex: 0,
    templateType: 'blank',
    widthSegments: [],
    heightPoints: [],
    marks: [],
    productLayers: productTypes.map((type) => ({ id: `layer-${Math.random()}`, type, position: { kind: 'fullWidth' } })),
    canvasPosition: { x: 0, y: 0 },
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

describe('canOpenMeasurementScreen', () => {
  it('sipariş seçiliyken true döner', () => {
    expect(canOpenMeasurementScreen('order-1')).toBe(true);
  });

  it('seçili sipariş yokken false döner', () => {
    expect(canOpenMeasurementScreen(null)).toBe(false);
  });
});

/** Tip sözleşmesi derleme zamanında sınanır — §6'daki alanların birebir karşılığı. */
describe('Order tipi', () => {
  it('boş F1-4 alanlarıyla ve boş oda listesiyle kurulabilir', () => {
    const order: Order = {
      id: 'order-1',
      customerId: 'customer-1',
      number: 1,
      mode: 'detailed',
      status: 'draft',
      orderDate: new Date().toISOString(),
      deliveryDate: null,
      modelNo: null,
      note: null,
      rooms: [],
    };

    expect(order.deliveryDate).toBeNull();
    expect(order.modelNo).toBeNull();
    expect(order.note).toBeNull();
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

describe('orderSummary', () => {
  it('hiç oda yoksa "—" döner', () => {
    expect(orderSummary({ rooms: [] })).toBe('—');
  });

  it('oda var ama hiç pencere yoksa "—" döner', () => {
    expect(orderSummary({ rooms: [makeRoom([])] })).toBe('—');
  });

  it('pencere var ama hiç ürün katmanı yoksa yalnız pencere sayısı basılır', () => {
    expect(orderSummary({ rooms: [makeRoom([makeWindow([]), makeWindow([])])] })).toBe('2 pencere');
  });

  it('tek tip, tek pencere', () => {
    expect(orderSummary({ rooms: [makeRoom([makeWindow(['tul'])])] })).toBe('Tül · 1 pencere');
  });

  it('çok tip, çok pencere — sıra ProductType bildirim sırası (alfabetik değil)', () => {
    // Bildirim sırası: tul, fon, stor, plise, kornis, toplama. Burada
    // pencerelere ekleme sırası TERSTEN (kornis önce, tul sonra) ama
    // özette hâlâ bildirim sırasında çıkmalı.
    const order = {
      rooms: [
        makeRoom([makeWindow(['kornis']), makeWindow(['tul', 'stor'])]),
        makeRoom([makeWindow([])]),
      ],
    };
    expect(orderSummary(order)).toBe('Tül, Stor, Korniş · 3 pencere');
  });

  it('aynı tip birden fazla pencerede geçse bile TEKİL listelenir', () => {
    const order = { rooms: [makeRoom([makeWindow(['tul']), makeWindow(['tul'])])] };
    expect(orderSummary(order)).toBe('Tül · 2 pencere');
  });
});
