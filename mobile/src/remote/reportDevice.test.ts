import { reportDeviceOnce, resetDeviceReport } from './reportDevice';

// Cihaz Bilgisi §3: süreçte bir kez, sessiz, çıkıştan sonra yeniden.
const mockRpc = jest.fn();
jest.mock('./client', () => ({ getClient: () => ({ rpc: (...args: unknown[]) => mockRpc(...args) }) }));
jest.mock('./clientId', () => ({ getClientId: () => '11111111-1111-1111-1111-111111111111' }));
jest.mock('./deviceInfo', () => ({
  collectDeviceInfo: () => ({ appVersion: '1.0.21', appBuild: 22, osVersion: '14 (API 34)', deviceModel: 'samsung SM-X210' }),
}));

beforeEach(() => {
  mockRpc.mockReset();
  mockRpc.mockResolvedValue({ data: null, error: null });
  resetDeviceReport();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('reportDeviceOnce', () => {
  it('RPC\'yi doğru parametrelerle çağırır', async () => {
    await reportDeviceOnce();
    expect(mockRpc).toHaveBeenCalledWith('report_client_device', {
      p_client_id: '11111111-1111-1111-1111-111111111111',
      p_app_version: '1.0.21',
      p_app_build: 22,
      p_os_version: '14 (API 34)',
      p_device_model: 'samsung SM-X210',
    });
  });

  it('başarıdan sonra ikinci çağrıda RPC çağrılmaz', async () => {
    await reportDeviceOnce();
    await reportDeviceOnce();
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it('eşzamanlı iki çağrı tek RPC yapar', async () => {
    await Promise.all([reportDeviceOnce(), reportDeviceOnce()]);
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });

  it('sunucu hatasında fırlatmaz, sonraki denemede yeniden dener', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(reportDeviceOnce()).resolves.toBeUndefined();
    await reportDeviceOnce();
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });

  it('ağ istisnasında fırlatmaz', async () => {
    mockRpc.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(reportDeviceOnce()).resolves.toBeUndefined();
  });

  it('çıkıştan sonra yeniden bildirir', async () => {
    await reportDeviceOnce();
    resetDeviceReport();
    await reportDeviceOnce();
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });
});
