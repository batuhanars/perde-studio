import { completedJobs, missingMeasurementJobs, monthlySeries, receivables, receivedPayments, upcomingDeliveries } from './accounting';
import type { Customer } from './customer';
import type { Order } from './order';
import { buildReport, type ReportInput } from './report';
import type { ProductLayer, Room } from './types';

const TODAY = '2026-12-22';
const DECEMBER = { from: '2026-12-01', to: '2026-12-31' };
const RANGES: ReportInput['range'][] = [
  DECEMBER,
  { from: '2026-11-01', to: '2026-11-30' },
  { from: '2026-01-01', to: '2026-12-31' },
  { from: '2025-12-31', to: '2026-01-01' },
  { from: '2020-01-01', to: '2030-12-31' },
];

function layer(id: string, quantity: number | null, unitPrice: number | null): ProductLayer {
  return {
    id,
    type: 'stor',
    width: null,
    height: null,
    note: null,
    included: true,
    addons: [],
    pricing: { fabricId: null, pleatTypeId: null, quantity, quantityManual: true, unitPrice },
  } as unknown as ProductLayer;
}

function room(layers: ProductLayer[]): Room {
  const win = { id: 'w', sortIndex: 0, widthSegments: [], leftHeight: null, rightHeight: null, productLayers: layers, canvasPosition: { x: 0, y: 0 }, note: null };
  return { id: 'r', sortIndex: 0, name: 'S1', windows: [win] } as unknown as Room;
}

/** Tek satırlı iş: Genel Toplam = `price` (`null` = fiyatı eksik satır). */
function order(number: number, orderDate: string, price: number | null, extra: Partial<Order> = {}): Order {
  return {
    id: `o${number}`,
    customerId: 'ayse',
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
    rooms: [room([layer(`l${number}`, price === null ? null : 1, price)])],
    ...extra,
  } as Order;
}

const locked = (day: string) => ({ lockedAt: `${day}T09:00:00.000Z`, completedAt: `${day}T09:00:00.000Z` });
const payment = (id: string, paidOn: string, amount: number, method: 'cash' | 'transfer' | 'card' | null = 'cash') => ({ id, paidOn, amount, method });

const CUSTOMERS = [
  { id: 'ayse', name: 'Ayşe' },
  { id: 'bora', name: 'Bora' },
  { id: 'cem', name: 'Cem' },
] as Customer[];

/** İptal, arşivli, eksik fiyat, kaporalı açık iş, fazla ödenmiş iş, ay ve yıl sınırı. */
const ORDERS: Order[] = [
  order(1, '2026-12-01', 1000.1, { ...locked('2026-12-02'), deposit: 100.2, depositMethod: 'cash', payments: [payment('p1', '2026-12-31', 50.3, 'card')] }),
  order(2, '2026-11-30', 500, { ...locked('2026-10-01'), customerId: 'bora', payments: [payment('p2', '2026-12-01', 100, null)] }),
  order(3, '2026-12-05', 400, { ...locked('2026-12-06'), archivedAt: '2026-12-07T00:00:00', customerId: 'bora' }),
  order(4, '2026-12-05', 999, { ...locked('2026-12-06'), cancelledAt: '2026-12-08T00:00:00', deposit: 999, depositMethod: 'cash' }),
  order(5, '2026-12-10', null, { ...locked('2026-12-11') }),
  order(6, '2026-12-12', 2000, { deposit: 300, depositMethod: 'transfer' }),
  order(7, '2026-12-13', 200, { ...locked('2026-12-14'), deposit: 250, depositMethod: 'cash' }),
  order(8, '2025-12-31', 700, { ...locked('2025-12-31'), customerId: 'cem', deposit: 70, depositMethod: 'cash', payments: [payment('p3', '2026-01-01', 30)] }),
];

const sum = <T>(rows: readonly T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);
const report = (range: ReportInput['range']) => buildReport({ orders: ORDERS, range, today: TODAY });

describe('rapor ile tutarlılık', () => {
  it.each(RANGES)('tamamlanan işler toplamı = ciro, alınan ödemeler toplamı = alınan para ($from – $to)', (range) => {
    const jobs = completedJobs(ORDERS, CUSTOMERS, range);
    expect(sum(jobs, (job) => job.grandTotal)).toBeCloseTo(report(range).revenue.total, 6);
    expect(jobs).toHaveLength(report(range).revenue.orderCount);
    expect(jobs.filter((job) => job.missingPrice)).toHaveLength(report(range).revenue.missingPriceOrderCount);
    expect(sum(receivedPayments(ORDERS, CUSTOMERS, range), (row) => row.amount)).toBeCloseTo(report(range).received.total, 6);
  });

  it('açık alacak toplamı = bekleyen tahsilat = yaş dilimleri toplamı = müşteri toplamları', () => {
    const result = receivables(ORDERS, CUSTOMERS, TODAY);
    const { pending } = report(DECEMBER);
    expect(result.total).toBeCloseTo(pending.total, 6);
    expect(result.orderCount).toBe(pending.orderCount);
    expect(sum(result.buckets, (bucket) => bucket.total)).toBeCloseTo(pending.total, 6);
    expect(sum(result.buckets, (bucket) => bucket.orderCount)).toBe(pending.orderCount);
    expect(sum(result.customers, (row) => row.total)).toBeCloseTo(pending.total, 6);
  });

  it('aylık serinin her ayı o ayın raporuna eşit', () => {
    for (const point of monthlySeries(ORDERS, TODAY, 12)) {
      const [year, month] = point.month.split('-').map(Number);
      const monthReport = report({ from: `${point.month}-01`, to: `${point.month}-${new Date(year, month, 0).getDate()}` });
      expect(point.revenue).toBe(monthReport.revenue.total);
      expect(point.received).toBe(monthReport.received.total);
    }
  });
});

describe('monthlySeries', () => {
  it('bu ay dahil son 12 ay, eskiden yeniye, yıl sınırını geçer, boş ay 0', () => {
    const series = monthlySeries(ORDERS, TODAY, 12);
    expect(series.map((point) => point.month)).toEqual([
      '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
      '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
    ]);
    expect(series[1]).toEqual({ month: '2026-02', revenue: 0, received: 0 });
    expect(series[0].received).toBe(30);
    expect(series[10].revenue).toBe(500);
    expect(monthlySeries([], '2026-01-05', 3).map((point) => point.month)).toEqual(['2025-11', '2025-12', '2026-01']);
  });
});

describe('completedJobs', () => {
  it('aralıktaki tamamlanan işler iş tarihine göre; satırda ödenen, kalan, teslim, fiyat eksiği', () => {
    const jobs = completedJobs(ORDERS, CUSTOMERS, DECEMBER);
    expect(jobs.map((job) => job.number)).toEqual([1, 3, 5, 7]);
    expect(jobs[0]).toMatchObject({
      orderId: 'o1',
      customerId: 'ayse',
      customerName: 'Ayşe',
      orderDay: '2026-12-01',
      completedAt: '2026-12-02T09:00:00.000Z',
      deliveryDate: null,
      grandTotal: 1000.1,
      missingPrice: false,
    });
    expect(jobs[0].paid).toBeCloseTo(150.5, 6);
    expect(jobs[0].remaining).toBeCloseTo(849.6, 6);
    expect(jobs[2].missingPrice).toBe(true);
    expect(jobs[3].remaining).toBe(-50);
  });

  it('müşterisi bulunamayan işte ad null', () => {
    expect(completedJobs([ORDERS[0]], [], DECEMBER)[0].customerName).toBeNull();
  });
});

describe('receivedPayments', () => {
  it('kapora iş tarihiyle, ödeme kendi gününde; tarih artan; açık işin tahsilatı girer, iptal girmez', () => {
    const rows = receivedPayments(ORDERS, CUSTOMERS, DECEMBER);
    expect(rows.map((row) => [row.day, row.number, row.kind, row.amount])).toEqual([
      ['2026-12-01', 1, 'deposit', 100.2],
      ['2026-12-01', 2, 'payment', 100],
      ['2026-12-12', 6, 'deposit', 300],
      ['2026-12-13', 7, 'deposit', 250],
      ['2026-12-31', 1, 'payment', 50.3],
    ]);
    expect(rows[1]).toMatchObject({ customerName: 'Bora', method: null, methodLabel: 'Belirtilmedi' });
    expect(rows[2].methodLabel).toBe('Havale/EFT');
  });
});

describe('receivables', () => {
  it('müşteri bazında, kalan azalan; altında işler kalan azalan; bekleme günü kilit gününden', () => {
    const result = receivables(ORDERS, CUSTOMERS, TODAY);
    expect(result.customers.map((row) => [row.customerName, row.jobs.map((job) => job.number)])).toEqual([
      ['Ayşe', [1]],
      ['Bora', [2, 3]],
      ['Cem', [8]],
    ]);
    expect(result.customers[1].total).toBe(800);
    expect(result.customers[1].jobs.map((job) => job.waitingDays)).toEqual([82, 16]);
    expect(result.customers[2].jobs[0].waitingDays).toBe(356);
  });

  it('yaş dilimi sınırları: 30, 31, 60, 61, 90, 91 gün', () => {
    // TODAY'den 30, 31, 60, 61, 90, 91 gün önce kilitlenmiş işler.
    const days = ['2026-11-22', '2026-11-21', '2026-10-23', '2026-10-22', '2026-09-23', '2026-09-22'];
    const orders = days.map((day, index) => order(index + 1, day, 10 ** index, locked(day)));
    const { buckets } = receivables(orders, CUSTOMERS, TODAY);
    expect(buckets.map((bucket) => [bucket.key, bucket.orderCount, bucket.total])).toEqual([
      ['0-30', 1, 1],
      ['31-60', 2, 110],
      ['61-90', 2, 11000],
      ['90+', 1, 100000],
    ]);
  });

  it('bekleme günü İstanbul takvimiyle: UTC 21:00 ertesi gündür; ileri tarihli kilit 0 gün', () => {
    const orders = [
      order(1, '2026-12-01', 10, { lockedAt: '2026-12-20T21:00:00.000Z', completedAt: '2026-12-20T21:00:00.000Z' }),
      order(2, '2026-12-01', 5, { lockedAt: '2026-12-23T09:00:00.000Z', completedAt: '2026-12-23T09:00:00.000Z' }),
    ];
    expect(receivables(orders, CUSTOMERS, TODAY).customers[0].jobs.map((job) => job.waitingDays)).toEqual([1, 0]);
  });
});

describe('upcomingDeliveries', () => {
  it('tarihi geçen ve 14 gün içindeki açık işler, tarih artan; tamamlanan, iptal, arşivli ve tarihsiz yok', () => {
    const due = (number: number, deliveryDate: string | null, extra: Partial<Order> = {}) => order(number, '2026-12-01', 1, { deliveryDate, ...extra });
    const orders = [
      due(1, '2027-01-05'), // tam 14. gün
      due(2, '2027-01-06'), // 15. gün: yok
      due(3, '2026-12-19'), // geçmiş
      due(4, '2026-12-22'), // bugün
      due(5, '2026-12-23', locked('2026-12-20')),
      due(6, '2026-12-23', { cancelledAt: '2026-12-20T00:00:00' }),
      due(7, '2026-12-23', { archivedAt: '2026-12-20T00:00:00' }),
      due(8, null),
      due(9, '2026-02-31'), // bozuk tarih
      due(10, '2025-12-30', { status: 'draft' }),
    ];
    expect(upcomingDeliveries(orders, CUSTOMERS, TODAY, 14).map((row) => [row.number, row.daysLeft])).toEqual([
      [10, -357],
      [3, -3],
      [4, 0],
      [1, 14],
    ]);
  });
});

describe('missingMeasurementJobs', () => {
  it('rapordaki "eksik ölçü" sayısıyla aynı küme, yeni iş üstte', () => {
    const measured = (number: number, day: string, height: number | null, extra: Partial<Order> = {}) => {
      const job = order(number, day, 1, extra);
      const win = { ...job.rooms[0].windows[0], widthSegments: [{ id: 's', width: 100, kind: 'glass' }], leftHeight: height, rightHeight: height, productLayers: [] };
      return { ...job, rooms: [{ ...job.rooms[0], windows: [win] }] } as unknown as Order;
    };
    const orders = [
      measured(1, '2026-12-01', null),
      measured(2, '2026-12-05', null, { archivedAt: '2026-12-06T00:00:00' }),
      measured(3, '2026-12-03', 240),
      measured(4, '2026-12-04', null, locked('2026-12-04')),
      measured(5, '2026-12-04', null, { cancelledAt: '2026-12-04T00:00:00' }),
    ];
    const jobs = missingMeasurementJobs(orders, CUSTOMERS);
    expect(jobs.map((job) => [job.number, job.missing > 0])).toEqual([
      [2, true],
      [1, true],
    ]);
    expect(jobs).toHaveLength(buildReport({ orders, range: DECEMBER, today: TODAY }).open.missing);
  });
});
