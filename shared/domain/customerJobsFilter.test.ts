import { buildFabricLabelMap } from './archiveSearch';
import {
  CUSTOMER_JOBS_FILTER_THRESHOLD,
  EMPTY_CUSTOMER_JOBS_FILTER,
  customerJobsCount,
  customerJobsView,
  type CustomerJobsFilter,
} from './customerJobsFilter';
import { newOrder, type Order } from './order';
import { createTul } from './product';
import type { Room } from './types';

const LABELS = buildFabricLabelMap([{ id: 'f1', brand: 'Şahin', model: 'İpek 12', color: 'Gül Kurusu' }]);

function room(name: string, fabricId: string | null = null): Room {
  const tul = createTul();
  return {
    id: `r-${name}`, sortIndex: 0, name,
    windows: [{ id: `w-${name}`, sortIndex: 0, leftHeight: null, rightHeight: null, canvasPosition: { x: 0, y: 0 }, note: null, widthSegments: [], productLayers: [{ ...tul, pricing: { ...tul.pricing, fabricId } }] }],
  };
}

function job(number: number, extra: Partial<Order> = {}): Order {
  return { ...newOrder({ id: `o${number}`, customerId: 'c1', number, orderDate: '2026-12-05T12:00:00' }), ...extra };
}

const LOCKED = '2026-12-06T10:00:00.000Z';
const JOBS = [
  job(12, { rooms: [room('Salon', 'f1')] }),
  job(2, { lockedAt: LOCKED, completedAt: LOCKED, rooms: [room('Yatak Odası')] }),
  job(3, { lockedAt: LOCKED, cancelledAt: LOCKED }),
  job(4, { cancelledAt: LOCKED, rooms: [room('ÇOCUK ODASI')] }),
  job(5),
  job(6),
];

const view = (filter: Partial<CustomerJobsFilter>, jobs: Order[] = JOBS) => customerJobsView(jobs, { ...EMPTY_CUSTOMER_JOBS_FILTER, ...filter }, LABELS);
const numbers = (filter: Partial<CustomerJobsFilter>) => view(filter).jobs.map((order) => order.number);

describe('customerJobsView', () => {
  it('eşik: 5 işte çubuk yok, 6 işte var', () => {
    expect(CUSTOMER_JOBS_FILTER_THRESHOLD).toBe(5);
    expect(view({}, JOBS.slice(0, 5)).showFilter).toBe(false);
    expect(view({}).showFilter).toBe(true);
  });

  it('5 işe inince kalan süzme uygulanmaz (gizli süzme yok)', () => {
    const result = view({ query: 'salon', status: 'cancelled' }, JOBS.slice(0, 5));
    expect(result.filtering).toBe(false);
    expect(result.jobs).toHaveLength(5);
  });

  it('arama sonucu azalsa da çubuk kalır; sayaç "n / toplam"', () => {
    const result = view({ query: 'salon' });
    expect(result.showFilter).toBe(true);
    expect(customerJobsCount(result, JOBS.length)).toBe('1 / 6');
    expect(customerJobsCount(view({ query: '  ' }), JOBS.length)).toBe('6');
  });

  it('durum: açık, tamamlandı, iptal (kilitli iptal iş iptaldir); sıra aynı', () => {
    expect(numbers({ status: 'open' })).toEqual([12, 5, 6]);
    expect(numbers({ status: 'completed' })).toEqual([2]);
    expect(numbers({ status: 'cancelled' })).toEqual([3, 4]);
  });

  it('iş no tam eşleşir; sayı kumaş adında da aranır (Müşteriler araması gibi)', () => {
    expect(numbers({ query: '6' })).toEqual([6]);
    // "2": 2 numaralı iş ve kumaşı "İpek 12" olan iş.
    expect(numbers({ query: '2' })).toEqual([12, 2]);
    expect(numbers({ query: '#2' })).toEqual([2]);
  });

  it('oda ve kumaş, Türkçe harf ve büyük/küçük duyarsız', () => {
    expect(numbers({ query: 'yatak odasi' })).toEqual([2]);
    expect(numbers({ query: 'çocuk' })).toEqual([4]);
    expect(numbers({ query: 'sahin' })).toEqual([12]);
    expect(numbers({ query: 'İPEK 12' })).toEqual([12]);
    expect(numbers({ query: 'GÜL' })).toEqual([12]);
  });

  it('arama ve durum birlikte; eşleşme yoksa boş', () => {
    expect(numbers({ query: 'oda', status: 'completed' })).toEqual([2]);
    expect(numbers({ query: 'mutfak' })).toEqual([]);
  });
});
