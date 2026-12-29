import { newOrder, type Order } from './order';
import { jobBalance } from './report';

const base = newOrder({ id: 'o', customerId: 'c', number: 1, orderDate: '2026-12-10T12:00:00' });
const done: Order = { ...base, lockedAt: '2026-12-11T10:00:00' };
const item = (unitPrice: number | null) => ({ id: 'i', name: 'Aparat', quantity: 2, unitPrice, gift: false }) as unknown as Order['items'][number];

describe('jobBalance', () => {
  it('tamamlanmamış işte para yazılmaz', () => {
    expect(jobBalance({ ...base, items: [item(100)] })).toBeNull();
  });

  it('tamamlanmış işte kalan tutar, borç bitince ödendi', () => {
    expect(jobBalance({ ...done, items: [item(100)] })).toEqual({ kind: 'remaining', amount: 200 });
    expect(jobBalance({ ...done, items: [item(100)], deposit: 200 })).toEqual({ kind: 'paid' });
  });

  it('fiyatı eksik işte "ödendi" denmez; iptal işte hiçbir şey yazılmaz', () => {
    expect(jobBalance({ ...done, items: [item(null)] })).toBeNull();
    expect(jobBalance({ ...done, items: [item(100)], cancelledAt: '2026-12-12T10:00:00' })).toBeNull();
  });
});
