import { completedOrder, installationSet, newOrder, reopenedCompletion, unlockedOrder } from './order';

const AT = '2026-12-29T09:00:00.000Z';
const open = newOrder({ id: 'o', customerId: 'c', number: 1, orderDate: AT });

describe('tamamlanma ve montaj günü (MT §2)', () => {
  it('completedOrder açık işi aynı anda kilitler; tamamlanmış işte aynı nesne', () => {
    const done = completedOrder(open, AT, 'delivered');
    expect(done).toMatchObject({ lockedAt: AT, completedAt: AT, completionKind: 'delivered' });
    expect(completedOrder(done, '2027-01-01T00:00:00.000Z', 'installed')).toBe(done);
  });
  it('onaylanmış işte kilit günü değişmez; geri alınca kilit ve montaj günü kalır', () => {
    const approved = { ...open, lockedAt: '2026-12-01T09:00:00.000Z', installationOn: '2026-12-30' };
    const back = reopenedCompletion(completedOrder(approved, AT, 'installed'));
    expect(back).toEqual(approved);
    expect(reopenedCompletion(approved)).toBe(approved);
  });
  it('unlockedOrder tamamlanmayı da kaldırır', () => {
    expect(unlockedOrder(completedOrder(open, AT, 'installed'))).toMatchObject({ lockedAt: null, completedAt: null, completionKind: null });
  });
  it('installationSet: yazar, boşaltır; bozuk tarih ve aynı gün değiştirmez; teslim tarihi oynamaz', () => {
    const set = installationSet(open, '2026-12-30', null);
    expect(set.installationOn).toBe('2026-12-30');
    expect(set.deliveryDate).toBe(open.deliveryDate);
    expect(installationSet(set, '30.12.2026', null)).toBe(set);
    expect(installationSet(set, '2026-12-30', null)).toBe(set);
    expect(installationSet(set, null, null).installationOn).toBeNull();
  });
});
