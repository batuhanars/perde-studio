import { CURRENT_SCHEMA_VERSION } from '../../persistence/migrations';
import { RemoteFailure } from '../errors';
import { createRemoteTransport } from './transport';

// Senkron K5-2: sürüm kapısı (contract §2b, test 5). Ağ sahte: RPC adı ve argümanları denetlenir.

const mockRpc = jest.fn();
jest.mock('../clientId', () => ({ getClientId: () => 'varsayilan-istemci' }));
jest.mock('../client', () => ({
  getClient: () => ({
    rpc: (name: string, args: Record<string, unknown>) => ({
      abortSignal: () => mockRpc(name, args),
    }),
  }),
}));

beforeEach(() => mockRpc.mockReset());

describe('transport sürüm kapısı', () => {
  it('push yüküne client_schema = CURRENT_SCHEMA_VERSION ve client_id eklenir; gönderilen satırlar aynen durur', async () => {
    mockRpc.mockResolvedValue({ data: { accepted: [], rejected: [] }, error: null });
    await createRemoteTransport(() => 'istemci-1').push({ tables: { customers: [{ id: 'c1' }] } });
    expect(mockRpc).toHaveBeenCalledWith('sync_push', {
      p_payload: { tables: { customers: [{ id: 'c1' }] }, client_schema: CURRENT_SCHEMA_VERSION, client_id: 'istemci-1' },
    });
  });

  it('pull p_client = CURRENT_SCHEMA_VERSION gönderir (tam indirmede de, farkta da)', async () => {
    mockRpc.mockResolvedValue({ data: { cursor: '1', company_settings: null, tables: {} }, error: null });
    await createRemoteTransport().pull(null);
    await createRemoteTransport().pull('42');
    expect(mockRpc).toHaveBeenNthCalledWith(1, 'sync_pull', { p_after: null, p_client: CURRENT_SCHEMA_VERSION });
    expect(mockRpc).toHaveBeenNthCalledWith(2, 'sync_pull', { p_after: '42', p_client: CURRENT_SCHEMA_VERSION });
  });

  it('SY426 hatası RemoteFailure(update_required) olarak fırlar', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: 'SY426', message: 'update_required', details: null, hint: null } });
    const error = await createRemoteTransport(() => 'istemci-1').push({ tables: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RemoteFailure);
    expect((error as RemoteFailure).kind).toBe('update_required');
  });
});
