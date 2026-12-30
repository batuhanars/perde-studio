import { deliveryCalendar, isMonthKey, monthGridDays, shiftMonth } from './deliveryCalendar';
import type { Order } from './order';

const TODAY = '2026-12-24';
const CUSTOMERS = [{ id: 'ayse', name: 'Ayşe', phone: null }];

function order(number: number, deliveryDate: string | null, extra: Partial<Order> = {}): Order {
  return { id: `o${number}`, number, customerId: 'ayse', deliveryDate, archivedAt: null, lockedAt: null, cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null, ...extra } as Order;
}

describe('monthGridDays', () => {
  it('starts on Monday and completes the weeks', () => {
    const days = monthGridDays('2026-12');
    expect(days).toHaveLength(35);
    expect(days[0]).toBe('2026-11-30');
    expect(days[34]).toBe('2027-01-03');
  });

  it('needs no lead days when the month starts on Monday', () => {
    expect(monthGridDays('2027-02')).toHaveLength(28);
    expect(monthGridDays('2027-02')[0]).toBe('2027-02-01');
  });

  it('spans six weeks when the month needs them', () => {
    expect(monthGridDays('2027-05')).toHaveLength(42);
  });
});

describe('shiftMonth / isMonthKey', () => {
  it('crosses the year boundary', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });

  it('rejects anything but YYYY-MM', () => {
    expect(isMonthKey('2026-12')).toBe(true);
    for (const value of ['2026-13', '2026-1', '', null, ['2026-12']]) expect(isMonthKey(value)).toBe(false);
  });
});

describe('deliveryCalendar', () => {
  it('marks past open jobs overdue, but not today and not completed ones', () => {
    const { byDay } = deliveryCalendar(
      [order(1, '2026-12-23'), order(2, TODAY), order(3, '2026-12-23', { lockedAt: '2026-12-22T10:00:00Z', completedAt: '2026-12-22T10:00:00Z' })],
      CUSTOMERS,
      TODAY
    );
    expect(byDay['2026-12-23'].map((job) => [job.number, job.state])).toEqual([[1, 'overdue'], [3, 'completed']]);
    expect(byDay[TODAY][0]).toMatchObject({ state: 'open', customerName: 'Ayşe' });
  });

  it('lists unfinished jobs before completed ones, then by number', () => {
    const jobs = [order(1, TODAY, { lockedAt: 'x', completedAt: 'x' }), order(5, TODAY), order(4, TODAY)];
    expect(deliveryCalendar(jobs, CUSTOMERS, TODAY).byDay[TODAY].map((job) => job.number)).toEqual([4, 5, 1]);
  });

  it('leaves out archived and cancelled jobs', () => {
    const jobs = [order(1, TODAY, { archivedAt: 'x' }), order(2, null, { cancelledAt: 'x' })];
    expect(deliveryCalendar(jobs, CUSTOMERS, TODAY)).toEqual({ byDay: {}, undated: [], installationsByDay: {} });
  });

  it('collects open jobs without a usable date, newest first', () => {
    const jobs = [order(1, null), order(2, 'bozuk'), order(3, null, { lockedAt: 'x', completedAt: 'x' })];
    expect(deliveryCalendar(jobs, [], TODAY).undated).toEqual([
      { orderId: 'o2', number: 2, customerName: null, state: 'open' },
      { orderId: 'o1', number: 1, customerName: null, state: 'open' },
    ]);
  });

  it('leaves jobs with a montage day out of the undated list', () => {
    const jobs = [order(1, null, { installationOn: TODAY }), order(2, null)];
    expect(deliveryCalendar(jobs, [], TODAY).undated.map((job) => job.number)).toEqual([2]);
  });

  it('puts jobs on their montage day, except ones delivered without montage', () => {
    const jobs = [
      order(1, null, { installationOn: TODAY }),
      order(2, null, { installationOn: TODAY, completedAt: 'x', completionKind: 'delivered' }),
      order(3, null, { installationOn: TODAY, cancelledAt: 'x' }),
    ];
    expect(deliveryCalendar(jobs, CUSTOMERS, TODAY).installationsByDay[TODAY].map((job) => job.number)).toEqual([1]);
  });
});
