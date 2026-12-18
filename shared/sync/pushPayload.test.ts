import type { CloudEntry } from './mapping';
import { customerToRow, orderToRow } from '../persistence/rows';
import { newCustomer } from '../domain/customer';
import { newOrder } from '../domain/order';
import { buildPushPayload, buildPartialRow, buildPushPayloadFromRows, withPushEnvelope } from './pushPayload';

describe('buildPushPayload', () => {
  it('girdileri tabloya göre toplar, company_settings ayrı alanda', () => {
    const entries: CloudEntry[] = [
      { table: 'customers', id: 'c1', row: { id: 'c1' } },
      { table: 'orders', id: 'o1', row: { id: 'o1' } },
      { table: 'orders', id: 'o2', row: { id: 'o2' } },
      { table: 'company_settings', id: null, row: { name: 'Firma' } },
    ];
    expect(buildPushPayload(entries)).toEqual({
      company_settings: { name: 'Firma' },
      tables: { customers: [{ id: 'c1' }], orders: [{ id: 'o1' }, { id: 'o2' }] },
    });
  });

  it('girdi yoksa boş tables', () => {
    expect(buildPushPayload([])).toEqual({ tables: {} });
  });
});

describe('withPushEnvelope', () => {
  it('client_schema ve client_id ekler, yükü değiştirmez', () => {
    const payload = buildPushPayload([{ table: 'customers', id: 'c1', row: { id: 'c1' } }]);
    const sent = withPushEnvelope(payload, { clientSchema: 27, clientId: '11111111-1111-1111-1111-111111111111' });
    expect(sent).toEqual({ tables: { customers: [{ id: 'c1' }] }, client_schema: 27, client_id: '11111111-1111-1111-1111-111111111111' });
    expect(payload).toEqual({ tables: { customers: [{ id: 'c1' }] } });
  });
});

describe('buildPushPayloadFromRows', () => {
  const customer = newCustomer({ id: 'c1', createdAt: '2026-12-18T10:00:00.000Z', name: ' Ayşe ', phone: '0555 000 00 01', address: 'Adres' })!;

  it('yerel satırı bulut satırına çevirip tabloya göre toplar', () => {
    const result = buildPushPayloadFromRows([{ table: 'customers', id: 'c1', row: customerToRow(customer) }]);
    expect(result).toEqual({
      ok: true,
      payload: {
        tables: {
          customers: [
            { id: 'c1', name: 'Ayşe', phone: '0555 000 00 01', address: 'Adres', created_at: '2026-12-18T10:00:00.000Z', archived_at: null, deleted: false },
          ],
        },
      },
    });
  });

  it('deleted: 1 olan girdi tombstone gider', () => {
    const result = buildPushPayloadFromRows([{ table: 'customers', id: 'c1', row: customerToRow(customer), deleted: 1 }]);
    expect(result.ok && result.payload.tables.customers?.[0].deleted).toBe(true);
  });

  it('çözülemeyen JSON satırı tüm yükü reddeder', () => {
    const result = buildPushPayloadFromRows([
      {
        table: 'order_contracts',
        id: 'o1',
        row: { id: 'o1', order_id: 'o1', snapshot: '{bozuk', customer_signature: null, customer_signed_at: null, seller_signature: null, seller_signed_at: null, customer_national_id: null, reopened_at: null },
      },
    ]);
    expect(result.ok).toBe(false);
  });
});

describe('kısmi satır (Web D2e)', () => {
  const customer = newCustomer({ id: 'c1', createdAt: '2026-12-18T10:00:00.000Z', name: 'Ayşe', phone: '0555 000 00 01', address: 'Adres' })!;
  const before = newOrder({ id: 'o1', customerId: 'c1', number: 5, orderDate: '2026-12-01T10:00:00.000Z' });
  const rowsOf = (after: typeof before, deleted?: 0 | 1) => [
    { table: 'orders' as const, id: 'o1', row: orderToRow(after), before: orderToRow(before), deleted },
  ];

  it('yalnız id + değişen sütun gider; değişmeyenler yükte yok', () => {
    const result = buildPushPayloadFromRows(rowsOf({ ...before, note: 'acele' }));
    expect(result).toEqual({ ok: true, payload: { tables: { orders: [{ id: 'o1', note: 'acele' }] } } });
  });

  it('tarih ve null doğru biçimde gider', () => {
    const result = buildPushPayloadFromRows(rowsOf({ ...before, deliveryDate: '2026-12-30', lockedAt: '2026-12-02T10:00:00Z' }));
    expect(result.ok && result.payload.tables.orders).toEqual([{ id: 'o1', delivery_date: '2026-12-30', locked_at: '2026-12-02T10:00:00Z' }]);
    const cleared = buildPushPayloadFromRows([
      { table: 'orders', id: 'o1', row: orderToRow(before), before: orderToRow({ ...before, note: 'x' }) },
    ]);
    expect(cleared.ok && cleared.payload.tables.orders).toEqual([{ id: 'o1', note: null }]);
  });

  it('değişiklik yoksa satır hiç gönderilmez', () => {
    expect(buildPushPayloadFromRows(rowsOf(before))).toEqual({ ok: true, payload: { tables: {} } });
  });

  it('before yoksa tam satır gider (yeni satır)', () => {
    const result = buildPushPayloadFromRows([{ table: 'orders', id: 'o1', row: orderToRow(before) }]);
    expect(result.ok && Object.keys(result.payload.tables.orders![0]).length).toBeGreaterThan(5);
  });

  it('buildPartialRow id her zaman var', () => {
    expect(buildPartialRow({ id: 'a', x: 1, y: 2 }, { id: 'a', x: 1, y: 3 })).toEqual({ id: 'a', y: 3 });
    expect(buildPartialRow({ id: 'a', x: 1 }, { id: 'a', x: 1 })).toBeNull();
  });

  it('silinme (tombstone) deleted ve boşaltılan alanlarla gider', () => {
    const result = buildPushPayloadFromRows([
      { table: 'customers', id: 'c1', row: { ...customerToRow(customer), name: '', phone: null, address: null }, before: customerToRow(customer), deleted: 1 },
    ]);
    expect(result.ok && result.payload.tables.customers).toEqual([{ id: 'c1', name: '', phone: null, address: null, deleted: true }]);
  });
});
