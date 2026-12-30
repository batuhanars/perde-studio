import type { Order } from './order';
import { buildReport, formatReportRange, percentChange, reportComparison, reportPresetOf, reportPresetRange, type ReportPreset } from './report';
import type { ProductLayer, Room } from './types';

const RANGE = { from: '2026-12-01', to: '2026-12-31' };
const TODAY = '2026-12-22';

function layer(id: string, type: string, quantity: number | null, unitPrice: number | null, included = true): ProductLayer {
  return {
    id,
    type,
    width: null,
    height: null,
    note: null,
    included,
    addons: [],
    pricing: { fabricId: null, pleatTypeId: null, quantity, quantityManual: true, unitPrice },
  } as unknown as ProductLayer;
}

function room(layers: ProductLayer[]): Room {
  const win = { id: 'w', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null };
  return { id: 'r', sortIndex: 0, name: 'S1', windows: layers.length === 0 ? [] : [win] } as unknown as Room;
}

function order(number: number, orderDate: string, extra: Partial<Order> = {}, layers: ProductLayer[] = []): Order {
  return {
    id: `o${number}`,
    customerId: 'c',
    number,
    status: 'measuring',
    orderDate: `${orderDate}T12:00:00`,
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
    depositMethod: null,
    payments: [],
    lockedAt: null,
    cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
    contract: null,
    items: [],
    rooms: [room(layers)],
    ...extra,
  } as Order;
}

const locked = { lockedAt: '2026-12-10T10:00:00', completedAt: '2026-12-10T10:00:00', status: 'measuring' } as const;
/** Onaylanmış, henüz tamamlanmamış. */
const approved = { lockedAt: '2026-12-10T10:00:00', status: 'measuring' } as const;
const build = (orders: Order[], range = RANGE) => buildReport({ orders, range, today: TODAY });

describe('buildReport', () => {
  it('boş veride her şey 0, listeler boş', () => {
    const report = build([]);
    expect(report.revenue).toEqual({ total: 0, orderCount: 0, missingPriceOrderCount: 0 });
    expect(report.received).toEqual({ total: 0, completed: 0, advance: 0, byMethod: [] });
    expect(report.pending).toEqual({ total: 0, orderCount: 0 });
    expect(report.open).toEqual({ total: 0, draft: 0, measuring: 0, missing: 0, onHold: 0, cancelledInRange: 0 });
    expect(report.topTypes).toEqual([]);
  });

  it('ciro: yalnız aralıktaki kilitli, iptal olmayan işlerin Genel Toplamı; arşivli dahil', () => {
    const orders = [
      order(1, '2026-12-05', { ...locked }, [layer('a', 'stor', 2, 100)]), // 200
      order(2, '2026-12-06', { ...locked, archivedAt: '2026-12-20T00:00:00' }, [layer('b', 'tul', 1, 300)]), // arşivli: 300
      order(3, '2026-12-07', {}, [layer('c', 'stor', 1, 999)]), // kilitsiz: ciroya girmez
      order(4, '2026-11-30', { ...locked }, [layer('d', 'stor', 1, 777)]), // aralık dışı
      order(5, '2026-12-08', { ...locked, cancelledAt: '2026-12-09T00:00:00' }, [layer('e', 'stor', 1, 555)]), // iptal
    ];
    expect(build(orders).revenue).toEqual({ total: 500, orderCount: 2, missingPriceOrderCount: 0 });
  });

  it('ciro: iskonto düşülür, fiyatı eksik iş sayılır', () => {
    const orders = [
      order(1, '2026-12-05', { ...locked, discount: 50 }, [layer('a', 'stor', 2, 100)]), // 150
      order(2, '2026-12-06', { ...locked }, [layer('b', 'tul', 1, 100), layer('c', 'tul', null, null)]),
    ];
    const { revenue } = build(orders);
    expect(revenue.total).toBe(250);
    expect(revenue.missingPriceOrderCount).toBe(1);
  });

  it('aralık sınırları dahil (from ve to günü)', () => {
    const orders = [
      order(1, '2026-12-01', { ...locked }, [layer('a', 'stor', 1, 10)]),
      order(2, '2026-12-31', { ...locked }, [layer('b', 'stor', 1, 20)]),
      order(3, '2027-01-01', { ...locked }, [layer('c', 'stor', 1, 40)]),
    ];
    expect(build(orders).revenue).toEqual({ total: 30, orderCount: 2, missingPriceOrderCount: 0 });
  });

  it('alınan para: kilitsiz işin kaporası da girer, ödemeler kendi tarihiyle, türe göre; iptal hariç', () => {
    const orders = [
      order(1, '2026-12-02', { deposit: 100, depositMethod: 'cash', payments: [
        { id: 'p1', paidOn: '2026-12-15', amount: 40, method: 'transfer' },
        { id: 'p2', paidOn: '2026-11-30', amount: 999, method: 'cash' }, // aralık dışı
        { id: 'p3', paidOn: '2026-12-31', amount: 10, method: null },
      ] }, [layer('a', 'stor', 1, 1000)]),
      order(2, '2026-11-20', { deposit: 500, depositMethod: 'cash', payments: [{ id: 'p4', paidOn: '2026-12-01', amount: 25, method: 'cash' }] }), // kapora aralık dışı, ödeme içinde
      order(3, '2026-12-03', { deposit: 800, depositMethod: 'cash', cancelledAt: '2026-12-04T00:00:00' }), // iptal: hiçbir rakama girmez
    ];
    const { received } = build(orders);
    expect(received.total).toBe(175);
    expect(received.byMethod.map((entry) => [entry.key, entry.amount])).toEqual([
      ['cash', 125],
      ['transfer', 40],
      ['unspecified', 10],
    ]);
    expect(received.byMethod[2].label).toBe('Belirtilmedi');
  });

  it('bekleyen tahsilat aralıktan bağımsız; yalnız kilitli, iptal olmayan, Kalan > 0', () => {
    const orders = [
      order(1, '2026-01-05', { ...locked, deposit: 100 }, [layer('a', 'stor', 1, 300)]), // kalan 200, aralık dışı olsa da girer
      order(2, '2026-12-05', { ...locked, deposit: 300 }, [layer('b', 'stor', 1, 300)]), // kalan 0
      order(3, '2026-12-06', { deposit: 0 }, [layer('c', 'stor', 1, 900)]), // kilitsiz
      order(4, '2026-12-07', { ...locked, cancelledAt: '2026-12-08T00:00:00' }, [layer('d', 'stor', 1, 900)]),
    ];
    expect(build(orders).pending).toEqual({ total: 200, orderCount: 1 });
    expect(build(orders, { from: '2020-01-01', to: '2020-01-02' }).pending).toEqual({ total: 200, orderCount: 1 });
  });

  it('açık işler aralıktan bağımsız, durum kırılımı; aralıkta iptal edilen sayılır', () => {
    const orders = [
      order(1, '2025-01-01', { status: 'draft' }),
      order(2, '2025-01-02', { status: 'measuring' }),
      order(3, '2025-01-03', { status: 'measuring' }),
      order(4, '2026-12-05', { ...locked }),
      order(5, '2026-12-05', { cancelledAt: '2026-12-09T10:00:00' }),
      order(6, '2026-12-05', { cancelledAt: '2026-10-09T10:00:00' }),
    ];
    const { open } = build(orders);
    expect(open).toEqual({ total: 3, draft: 1, measuring: 2, missing: 0, onHold: 0, cancelledInRange: 1 });
  });

  it('en çok satan türler: ciroya giren işlerde dahil katmanlar, tutara göre azalan, ilk 5', () => {
    const orders = [
      order(1, '2026-12-05', { ...locked }, [
        layer('a', 'stor', 1, 100),
        layer('b', 'stor', 1, 150),
        layer('c', 'tul', 1, 300),
        layer('d', 'fon', 1, 999, false), // dahil değil
        layer('e', 'zebra', 1, 10),
        layer('f', 'jaluzi', 1, 20),
        layer('g', 'plise', 1, 30),
        layer('h', 'guneslik', 1, 40),
      ]),
      order(2, '2026-12-06', {}, [layer('i', 'fon', 1, 5000)]), // kilitsiz: türe girmez
    ];
    const { topTypes } = build(orders);
    expect(topTypes.map((row) => row.type)).toEqual(['tul', 'stor', 'guneslik', 'plise', 'jaluzi']);
    expect(topTypes[1]).toMatchObject({ count: 2, amount: 250, label: 'Stor' });
    expect(topTypes).toHaveLength(5);
  });
});

describe('reportPresetRange / formatReportRange', () => {
  it('bu ay, geçen ay, bu yıl', () => {
    expect(reportPresetRange('thisMonth', '2026-12-22')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(reportPresetRange('lastMonth', '2026-03-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(reportPresetRange('lastMonth', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(reportPresetRange('thisYear', '2026-12-22')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('aralık metni', () => {
    expect(formatReportRange({ from: '2026-12-01', to: '2026-12-31' })).toBe('1–31 Aralık 2026');
    expect(formatReportRange({ from: '2026-11-28', to: '2026-12-03' })).toBe('28 Kasım – 3 Aralık 2026');
    expect(formatReportRange({ from: '2025-12-28', to: '2026-01-03' })).toBe('28 Aralık 2025 – 3 Ocak 2026');
    expect(formatReportRange({ from: '2026-12-05', to: '2026-12-05' })).toBe('5 Aralık 2026');
  });
});

describe('reportComparison / percentChange', () => {
  const compare = (preset: ReportPreset, today: string) => reportComparison(reportPresetRange(preset, today), today)?.range;

  it('bu ay, geçen ayın aynı gününe kadar kıyaslanır', () => {
    expect(compare('thisMonth', '2026-12-24')).toEqual({ from: '2026-11-01', to: '2026-11-24' });
    expect(compare('thisMonth', '2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-10' });
  });

  it('geçen ay daha kısaysa son gününde durur', () => {
    expect(compare('thisMonth', '2026-03-31')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('geçen ay, ondan önceki tam ayla kıyaslanır', () => {
    expect(compare('lastMonth', '2026-12-24')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(compare('lastMonth', '2026-01-10')).toEqual({ from: '2025-11-01', to: '2025-11-30' });
  });

  it('bu yıl, geçen yılın aynı gününe kadar kıyaslanır (29 Şubat dahil)', () => {
    expect(compare('thisYear', '2026-12-24')).toEqual({ from: '2025-01-01', to: '2025-12-24' });
    expect(compare('thisYear', '2028-02-29')).toEqual({ from: '2027-01-01', to: '2027-02-28' });
  });

  it('bugün, dünle kıyaslanır (yıl başı dahil)', () => {
    expect(reportPresetRange('today', '2026-12-24')).toEqual({ from: '2026-12-24', to: '2026-12-24' });
    expect(compare('today', '2027-01-01')).toEqual({ from: '2026-12-31', to: '2026-12-31' });
  });

  it('bu hafta pazartesiden pazara; geçen haftanın aynı gününe kadar kıyaslanır', () => {
    // 2026-12-24 perşembe, 2026-12-27 pazar, 2026-12-28 pazartesi.
    expect(reportPresetRange('thisWeek', '2026-12-24')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(reportPresetRange('thisWeek', '2026-12-27')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(reportPresetRange('thisWeek', '2026-12-28')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(compare('thisWeek', '2026-12-24')).toEqual({ from: '2026-12-14', to: '2026-12-17' });
  });

  it('aralığın hazır karşılığı bulunur, elle seçilende null', () => {
    const presets: ReportPreset[] = ['today', 'thisWeek', 'thisMonth', 'lastMonth', 'thisYear'];
    for (const preset of presets) expect(reportPresetOf(reportPresetRange(preset, '2026-12-24'), '2026-12-24')).toBe(preset);
    expect(reportPresetOf({ from: '2026-12-03', to: '2026-12-09' }, '2026-12-24')).toBeNull();
  });

  it('elle seçilen aralıkta kıyas yok', () => {
    expect(reportComparison({ from: '2026-12-03', to: '2026-12-09' }, '2026-12-24')).toBeNull();
  });

  it('yüzde değişim; önceki dönem 0 ise null', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(0, 100)).toBe(-100);
    expect(percentChange(100, 0)).toBeNull();
  });
});

it('onaylanmış iş ciroya ve alacağa girmez; devam eden işlerde kalan tutarıyla sayılır', () => {
  const report = build([
    order(1, '2026-12-05', approved, [layer('a', 'tul', 2, 100)]),
    order(2, '2026-12-05', locked, [layer('b', 'tul', 1, 100)]),
    order(3, '2026-12-05', { ...approved, cancelledAt: '2026-12-06T10:00:00' }, [layer('c', 'tul', 1, 100)]),
  ]);
  expect(report.ongoing).toEqual({ total: 200, orderCount: 1 });
  expect(report.revenue.total).toBe(100);
  expect(report.pending).toEqual({ total: 100, orderCount: 1 });
});
