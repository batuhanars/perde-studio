import { installationSection, pendingInstallations } from '@shared/domain/installation';
import type { Order } from '@shared/domain/order';

const TODAY = '2026-12-10';
const AT = '2026-12-09T09:00:00.000Z';
const item = (supplyStatus: string) => ({ id: 'i', supplyStatus });

function order(extra: Record<string, unknown> = {}): Order {
  return {
    number: 1, lockedAt: null, completedAt: null, completionKind: null, cancelledAt: null, archivedAt: null,
    installationOn: null, installationTime: null, rooms: [], items: [item('in_shop')], ...extra,
  } as unknown as Order;
}
const state = (extra: Record<string, unknown> = {}, canWrite = true) => installationSection(order(extra), TODAY, canWrite, false).state;

describe('installationSection', () => {
  it('tarih yokken ürün durumuna bakar', () => {
    expect(state()).toBe('ready');
    expect(state({ items: [item('ordered')] })).toBe('unplanned');
    expect(state({ items: [] })).toBe('none');
  });

  it('tarih varken günü gelmiş mi ona bakar', () => {
    expect(state({ installationOn: '2026-12-11' })).toBe('scheduled');
    expect(state({ installationOn: TODAY })).toBe('due');
    expect(state({ installationOn: '2026-12-01' })).toBe('due');
  });

  it('tamamlanmış iş tamamlandı hâlindedir', () => {
    expect(state({ completedAt: AT, installationOn: TODAY })).toBe('completed');
  });

  it('salt okunur, arşivli ve iptal işte yazılamaz', () => {
    expect(installationSection(order({ installationOn: TODAY }), TODAY, false, false)).toEqual({ state: 'readonly', writable: false });
    expect(state({ installationOn: TODAY, archivedAt: AT })).toBe('readonly');
    expect(state({ installationOn: TODAY, cancelledAt: AT })).toBe('none');
    expect(state({}, false)).toBe('none');
    expect(installationSection(order({ completedAt: AT }), TODAY, false, false).writable).toBe(false);
  });

  it('arşivdeki müşterinin işi tamamlanamaz', () => {
    expect(installationSection(order({ installationOn: TODAY }), TODAY, true, true)).toEqual({ state: 'readonly', writable: false });
    expect(installationSection(order(), TODAY, true, true)).toEqual({ state: 'none', writable: false });
  });
});

it('bekleyen montajlar: günü gelmiş ve bitmemiş işler, eski gün üstte', () => {
  const jobs = [
    order({ number: 1, installationOn: TODAY }),
    order({ number: 2, installationOn: '2026-12-01' }),
    order({ number: 3, installationOn: '2026-12-11' }),
    order({ number: 4, installationOn: TODAY, completedAt: AT }),
    order({ number: 5, installationOn: TODAY, cancelledAt: AT }),
    order({ number: 6, installationOn: TODAY, customerId: 'arsivde' }),
  ];
  expect(pendingInstallations(jobs, [{ id: 'arsivde', archivedAt: AT }], TODAY).map((job) => job.number)).toEqual([2, 1]);
});
