import type { CloudEntry } from './mapping';
import { customerToRow } from '../persistence/rows';
import { newCustomer } from '../domain/customer';
import { buildPushPayload, buildPushPayloadFromRows, withPushEnvelope } from './pushPayload';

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
