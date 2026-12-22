import { cancelledOrderIdsHit } from './cancelledGuard';
import type { LocalRowEntry } from './pushPayload';

// Teslim Revize BE2: panelin iptal sipariş yazma kapısı (saf mantık).
const CANCELLED = new Set(['o1']);
const orderRow = (id: string, extra: Record<string, unknown>): Record<string, unknown> => ({ id, delivery_date: null, note: null, archived_at: null, cancelled_at: '2026-12-22T10:00:00.000Z', ...extra });
const entry = (table: string, id: string, row: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ table, id, row, ...extra }) as unknown as LocalRowEntry;

describe('cancelledOrderIdsHit', () => {
  it('iptal siparişin teslim/not/ödeme/oda yazımını reddeder', () => {
    const before = orderRow('o1', {});
    expect(cancelledOrderIdsHit([entry('orders', 'o1', orderRow('o1', { delivery_date: '2026-12-30' }), { before })], CANCELLED)).toEqual(['o1']);
    expect(cancelledOrderIdsHit([entry('order_payments', 'p1', { id: 'p1', order_id: 'o1' })], CANCELLED)).toEqual(['o1']);
    expect(cancelledOrderIdsHit([entry('rooms', 'r1', { id: 'r1', order_id: 'o1' })], CANCELLED)).toEqual(['o1']);
    expect(cancelledOrderIdsHit([entry('order_contracts', 'o1', { id: 'o1' })], CANCELLED)).toEqual(['o1']);
  });
  it('başka siparişe ve iptal olmayana dokunmaz', () => {
    expect(cancelledOrderIdsHit([entry('order_payments', 'p1', { id: 'p1', order_id: 'o2' })], CANCELLED)).toEqual([]);
    expect(cancelledOrderIdsHit([entry('customers', 'c1', { id: 'c1' })], CANCELLED)).toEqual([]);
    expect(cancelledOrderIdsHit([entry('orders', 'o1', orderRow('o1', {}))], new Set())).toEqual([]);
  });
  it('iptali geri alma, arşivleme ve silme geçer', () => {
    const before = orderRow('o1', {});
    expect(cancelledOrderIdsHit([entry('orders', 'o1', orderRow('o1', { cancelled_at: null }), { before })], CANCELLED)).toEqual([]);
    expect(cancelledOrderIdsHit([entry('orders', 'o1', orderRow('o1', { archived_at: 'x' }), { before })], CANCELLED)).toEqual([]);
    expect(
      cancelledOrderIdsHit([entry('orders', 'o1', orderRow('o1', {}), { deleted: 1 }), entry('rooms', 'r1', { id: 'r1', order_id: 'o1' }, { deleted: 1 })], CANCELLED),
    ).toEqual([]);
  });
});
