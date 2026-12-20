import type { Customer } from '../domain/customer';
import { newOrder, type Order } from '../domain/order';
import { archiveCustomerPlan } from '../domain/recordActions';
import { buildPushPayloadFromRows } from './pushPayload';
import { customerDeleteRows, orderDeleteRows, planRowGroups } from './recordWrite';

const AT = '2026-12-20T10:00:00.000Z';
const customer: Customer = { id: 'c1', name: 'Ayşe', phone: '555', address: 'Adres', createdAt: AT, archivedAt: null };
const order = (id: string, customerId = 'c1'): Order => ({
  ...newOrder({ id, customerId, number: 1, orderDate: AT }),
  rooms: [{ id: `${id}-r`, name: 'Salon', sortIndex: 0, windows: [], note: null } as unknown as Order['rooms'][number]],
  contract: {
    snapshot: '{}',
    customerSignature: { width: 1, height: 1, strokes: [[0, 0, 1, 1]] },
    customerSignedAt: AT,
    sellerSignature: null,
    sellerSignedAt: null,
  } as unknown as Order['contract'],
});

describe('planRowGroups', () => {
  it('arşiv satırı yalnız archived_at gönderir; sipariş ve müşteri ayrı gruplarda', () => {
    const groups = planRowGroups(archiveCustomerPlan(customer, [order('o1')], AT));
    const orderPayload = buildPushPayloadFromRows(groups.orderRows);
    const customerPayload = buildPushPayloadFromRows(groups.customerRows);
    expect(orderPayload.ok && orderPayload.payload.tables.orders).toEqual([{ id: 'o1', archived_at: AT }]);
    expect(customerPayload.ok && customerPayload.payload.tables.customers).toEqual([{ id: 'c1', archived_at: AT }]);
  });
});

describe('orderDeleteRows', () => {
  const rows = orderDeleteRows(order('o1'));
  it('bütün satırlar silinmiş, imzalı sözleşme dahil', () => {
    expect(rows.length).toBeGreaterThan(2);
    expect(rows.every((row) => row.deleted === 1)).toBe(true);
    expect(rows.map((row) => row.table)).toEqual(expect.arrayContaining(['orders', 'rooms', 'order_contracts']));
  });
  it('sözleşmenin kişisel sütunları boşaltılır', () => {
    const contract = rows.find((row) => row.table === 'order_contracts')!.row as unknown as Record<string, unknown>;
    expect(contract.customer_signature).toBeNull();
    expect(contract.snapshot).toBe('');
  });
});

describe('customerDeleteRows', () => {
  it('iki grup: yalnız müşterinin siparişleri, müşteri satırı ayrı ve kişisel alanları boş', () => {
    const groups = customerDeleteRows(customer, [order('o1'), order('o2', 'c9')]);
    expect(groups.orderRows.every((row) => row.deleted === 1)).toBe(true);
    expect(groups.orderRows.filter((row) => row.table === 'orders').map((row) => row.id)).toEqual(['o1']);
    expect(groups.customerRows).toHaveLength(1);
    expect(groups.customerRows[0]).toMatchObject({ table: 'customers', id: 'c1', deleted: 1 });
    expect(groups.customerRows[0].row).toMatchObject({ name: '', phone: null, address: null });
  });
});
