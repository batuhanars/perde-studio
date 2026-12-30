import { lockedOrder, type Order } from '../domain/order';
import { orderChangeRows } from './orderRowsDiff';
import { buildPushPayloadFromRows } from './pushPayload';

// PT: işi tamamlama.

const AT = '2026-12-23T10:00:00.000Z';
const open: Order = {
  id: '00000000-0000-4000-8000-000000000001',
  customerId: '00000000-0000-4000-8000-000000000002',
  number: 7,
  status: 'measuring',
  orderDate: '2026-12-01T00:00:00.000Z',
  modelNo: null,
  note: 'not',
  discount: null,
  discountPercent: null,
  discountDivisor: null,
  discountIncludesItems: true,
  deposit: 100,
  depositMethod: null,
  payments: [],
  deliveryDate: null,
  paymentTerms: null,
  lockedAt: null,
  cancelledAt: null, installationOn: null, installationTime: null, completedAt: null, completionKind: null, onHoldAt: null, onHoldNote: null, depositOn: null,
  archivedAt: null,
  contract: null,
  rooms: [],
  items: [],
};

describe('lockedOrder', () => {
  it('yalnız lockedAt değişir', () => {
    expect(lockedOrder(open, AT)).toEqual({ ...open, lockedAt: AT });
  });

  it('zaten tamamlanmışsa aynı nesne', () => {
    const done = { ...open, lockedAt: '2026-12-02T00:00:00.000Z' };
    expect(lockedOrder(done, AT)).toBe(done);
  });

  it('gönderilen yükte yalnız id ve locked_at var', () => {
    const built = buildPushPayloadFromRows(orderChangeRows(open, lockedOrder(open, AT)));
    expect(built.ok && built.payload.tables).toEqual({ orders: [{ id: open.id, locked_at: AT }] });
  });
});
