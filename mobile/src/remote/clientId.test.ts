import { clearSyncCache } from '../store/syncCache';
import { CLIENT_ID_KEY, getClientId, resetClientIdCacheForTests } from './clientId';

// Web D1 §2a: istemci kimliği ilk kullanımda üretilir, cihazda kalıcıdır.
const mockKv = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockKv.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      mockKv.set(key, value);
    },
    removeItemSync: (key: string) => {
      mockKv.delete(key);
    },
  },
}));

beforeEach(() => {
  mockKv.clear();
  resetClientIdCacheForTests();
});

describe('getClientId', () => {
  it('ilk çağrıda UUID üretir ve saklar', () => {
    const id = getClientId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(mockKv.get(CLIENT_ID_KEY)).toBe(id);
  });

  it('aynı oturumda hep aynı kimliği verir', () => {
    expect(getClientId()).toBe(getClientId());
  });

  it('uygulama yeniden açılınca (bellek önbelleği sıfır) saklanan kimliği okur', () => {
    const first = getClientId();
    resetClientIdCacheForTests();
    expect(getClientId()).toBe(first);
  });

  it('Çıkış Yap sync önbelleğini temizlese de kimlik silinmez', () => {
    const id = getClientId();
    clearSyncCache();
    resetClientIdCacheForTests();
    expect(getClientId()).toBe(id);
  });
});
