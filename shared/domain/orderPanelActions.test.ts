import { contractTombstoneRow } from '../persistence/tombstone';
import { buildPushPayloadFromRows } from '../sync/pushPayload';
import type { OrderContract } from './contract';
import { editedOrderHeader, newOrder, unlockedOrder } from './order';

const contract = { snapshot: {}, customerSignature: null, customerSignedAt: '2026-12-01T10:00:00.000Z', sellerSignature: null, sellerSignedAt: null, customerNationalId: null, reopenedAt: null } as unknown as OrderContract;
const base = newOrder({ id: 'o1', customerId: 'c1', number: 5, orderDate: '2026-12-01T10:00:00.000Z' });
const locked = { ...base, lockedAt: '2026-12-02T10:00:00.000Z', contract };

describe('unlockedOrder', () => {
  it('kilitsiz siparişte aynı nesneyi döner', () => {
    expect(unlockedOrder(base)).toBe(base);
  });
  it('varsayılan: kilit kalkar, sözleşme silinir', () => {
    const next = unlockedOrder(locked);
    expect(next.lockedAt).toBeNull();
    expect(next.contract).toBeNull();
  });
  it('keepContract: sözleşme kalır, reopenedAt yazılır', () => {
    const next = unlockedOrder(locked, { keepContract: true, at: '2026-12-18T09:00:00.000Z' });
    expect(next.lockedAt).toBeNull();
    expect(next.contract).toEqual({ ...contract, reopenedAt: '2026-12-18T09:00:00.000Z' });
  });
  it('keepContract ama sözleşme yok: sözleşme null kalır', () => {
    expect(unlockedOrder({ ...locked, contract: null }, { keepContract: true }).contract).toBeNull();
  });
});

describe('editedOrderHeader', () => {
  it('teslim tarihi ve notu yazar, notu kırpar, boş notu null yapar', () => {
    expect(editedOrderHeader(base, { deliveryDate: '2026-12-30', note: '  acele  ' })).toMatchObject({ deliveryDate: '2026-12-30', note: 'acele' });
    expect(editedOrderHeader({ ...base, note: 'x' }, { deliveryDate: null, note: '   ' }).note).toBeNull();
  });
  it('değişiklik yoksa aynı nesne', () => {
    expect(editedOrderHeader(base, { deliveryDate: null, note: null })).toBe(base);
  });
  it('kilitliyken not değişmez, teslim tarihi değişir', () => {
    const next = editedOrderHeader({ ...locked, note: 'eski' }, { deliveryDate: '2026-12-30', note: 'yeni' });
    expect(next.note).toBe('eski');
    expect(next.deliveryDate).toBe('2026-12-30');
  });
  it('bozuk tarih yok sayılır', () => {
    expect(editedOrderHeader(base, { deliveryDate: '30.12.2026', note: null })).toBe(base);
  });
});

describe('contractTombstoneRow', () => {
  it('kişisel alanları boş tombstone olarak buluta gider', () => {
    const result = buildPushPayloadFromRows([contractTombstoneRow('o1')]);
    expect(result.ok && result.payload.tables.order_contracts).toEqual([
      { id: 'o1', order_id: 'o1', snapshot: {}, customer_signature: null, customer_signed_at: null, seller_signature: null, seller_signed_at: null, customer_national_id: null, reopened_at: null, deleted: true },
    ]);
  });
});
