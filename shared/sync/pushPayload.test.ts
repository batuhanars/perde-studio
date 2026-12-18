import type { CloudEntry } from './mapping';
import { buildPushPayload, withPushEnvelope } from './pushPayload';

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
