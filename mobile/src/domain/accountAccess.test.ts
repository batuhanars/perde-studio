import { type AccountStatus, daysLeft, estimateServerNow, evaluateAccess } from './accountAccess';

function status(overrides: Partial<AccountStatus> = {}): AccountStatus {
  return {
    memberId: 'm1',
    fullName: 'Ayşe Usta',
    role: 'owner',
    active: true,
    companyId: 'c1',
    companyName: 'Usta Perde',
    subscriptionEndsOn: '2026-12-10',
    serverNow: '2026-12-01T09:00:00Z',
    ...overrides,
  };
}

const at = (iso: string) => Date.parse(iso);

describe('estimateServerNow', () => {
  it('geçen süreyi sunucu saatine ekler', () => {
    expect(
      estimateServerNow({ serverNowAtFetch: 1_000_000, deviceNowAtFetch: 50_000, deviceNow: 80_000, clockHighWater: 80_000 }),
    ).toBe(1_030_000);
  });

  it('cihaz saati geri alınırsa tahmin geriye gitmez (high-water)', () => {
    const base = { serverNowAtFetch: 1_000_000, deviceNowAtFetch: 50_000 };
    const before = estimateServerNow({ ...base, deviceNow: 90_000, clockHighWater: 90_000 });
    const afterRollback = estimateServerNow({ ...base, deviceNow: 10_000, clockHighWater: 90_000 });
    expect(afterRollback).toBe(before);
  });

  it('cihaz saati çekim anının gerisindeyse geçen süre 0, tahmin sunucu saatinden küçük olmaz', () => {
    expect(
      estimateServerNow({ serverNowAtFetch: 1_000_000, deviceNowAtFetch: 50_000, deviceNow: 20_000, clockHighWater: 20_000 }),
    ).toBe(1_000_000);
  });
});

describe('daysLeft / evaluateAccess — İstanbul günü', () => {
  it('bitiş günü 23:59 (+03) uyarı, ertesi gün 00:00 (+03) tolerans (grace)', () => {
    const s = status();
    expect(daysLeft('2026-12-10', at('2026-12-10T23:59:00+03:00'))).toBe(0);
    expect(evaluateAccess(s, at('2026-12-10T23:59:00+03:00'))).toEqual({ kind: 'warning', daysLeft: 0 });
    expect(daysLeft('2026-12-10', at('2026-12-11T00:00:00+03:00'))).toBe(-1);
    expect(evaluateAccess(s, at('2026-12-11T00:00:00+03:00'))).toEqual({ kind: 'grace', readOnlyFrom: '2026-12-18' });
  });

  it('UTC gününün değişmediği ama İstanbul gününün değiştiği saat (21:00Z) doğru', () => {
    expect(daysLeft('2026-12-10', at('2026-12-10T20:59:59Z'))).toBe(0);
    expect(daysLeft('2026-12-10', at('2026-12-10T21:00:00Z'))).toBe(-1);
  });

  it('owner: 0..6 gün uyarı, 7 gün açık', () => {
    const s = status({ subscriptionEndsOn: '2026-12-10' });
    expect(evaluateAccess(s, at('2026-12-04T12:00:00+03:00'))).toEqual({ kind: 'warning', daysLeft: 6 });
    expect(evaluateAccess(s, at('2026-12-03T12:00:00+03:00'))).toEqual({ kind: 'open' });
  });

  it('staff için uyarı yok', () => {
    const s = status({ role: 'staff' });
    expect(evaluateAccess(s, at('2026-12-09T12:00:00+03:00'))).toEqual({ kind: 'open' });
  });

  it('tolerans sınırları: left 0 uyarı, -1 ve -7 grace, -8 salt okunur', () => {
    const s = status({ subscriptionEndsOn: '2026-12-10' });
    expect(evaluateAccess(s, at('2026-12-10T12:00:00+03:00'))).toEqual({ kind: 'warning', daysLeft: 0 });
    expect(evaluateAccess(s, at('2026-12-11T12:00:00+03:00'))).toEqual({ kind: 'grace', readOnlyFrom: '2026-12-18' });
    expect(evaluateAccess(s, at('2026-12-17T12:00:00+03:00'))).toEqual({ kind: 'grace', readOnlyFrom: '2026-12-18' });
    expect(evaluateAccess(s, at('2026-12-18T00:00:00+03:00'))).toEqual({ kind: 'readOnly' });
    expect(evaluateAccess(s, at('2027-03-01T12:00:00+03:00'))).toEqual({ kind: 'readOnly' });
  });

  it('readOnlyFrom ay sınırını aşar (bitiş 28 Aralık -> 5 Ocak)', () => {
    const s = status({ subscriptionEndsOn: '2026-12-28' });
    expect(evaluateAccess(s, at('2026-12-29T12:00:00+03:00'))).toEqual({ kind: 'grace', readOnlyFrom: '2027-01-05' });
  });

  it('staff için de tolerans ve salt okunur durumu aynı (şerit farkı arayüzde, role göre)', () => {
    const s = status({ role: 'staff', subscriptionEndsOn: '2026-12-10' });
    expect(evaluateAccess(s, at('2026-12-11T12:00:00+03:00'))).toEqual({ kind: 'grace', readOnlyFrom: '2026-12-18' });
    expect(evaluateAccess(s, at('2026-12-19T12:00:00+03:00'))).toEqual({ kind: 'readOnly' });
  });

  it('active=false her zaman kilit (tarih ileride olsa bile)', () => {
    const s = status({ active: false, subscriptionEndsOn: '2027-12-31' });
    expect(evaluateAccess(s, at('2026-12-01T12:00:00+03:00'))).toEqual({ kind: 'locked', reason: 'inactive' });
  });

  it('ay ve yıl sınırında gün sayımı doğru', () => {
    expect(daysLeft('2027-01-02', at('2026-12-31T12:00:00+03:00'))).toBe(2);
  });
});
