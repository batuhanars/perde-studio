const mockSecure = new Map<string, string>();
const mockKv = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockSecure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (!/^[A-Za-z0-9._-]+$/.test(key)) throw new Error(`invalid secure-store key: ${key}`);
    mockSecure.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockSecure.delete(key);
  },
}));

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => mockKv.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      mockKv.set(key, value);
    },
    removeItem: async (key: string) => {
      mockKv.delete(key);
    },
  },
}));

jest.mock('expo-crypto', () => ({
  getRandomBytes: (count: number) => Uint8Array.from({ length: count }, (_, i) => (i * 7 + 3) % 256),
}));

import { encryptedStorage, toSecureStoreKey } from './encryptedStorage';

const SESSION = JSON.stringify({ access_token: 'eyJabc.def', user: { email: 'usta@örnek.com' } });

beforeEach(() => {
  mockSecure.clear();
  mockKv.clear();
});

describe('encryptedStorage', () => {
  it('yaz/oku gidiş-dönüş (Türkçe karakter dahil)', async () => {
    await encryptedStorage.setItem('perde-auth-session', SESSION);
    expect(await encryptedStorage.getItem('perde-auth-session')).toBe(SESSION);
  });

  it('kv-store düz oturum metnini içermez', async () => {
    await encryptedStorage.setItem('perde-auth-session', SESSION);
    const stored = mockKv.get('perde-auth-session') ?? '';
    expect(stored).not.toContain('eyJ');
    expect(stored).not.toContain('usta');
  });

  it('anahtar parçası eksikse null (Keystore anahtarı gelmedi)', async () => {
    await encryptedStorage.setItem('k', SESSION);
    mockSecure.clear();
    expect(await encryptedStorage.getItem('k')).toBeNull();
  });

  it('şifreli metin eksikse null', async () => {
    await encryptedStorage.setItem('k', SESSION);
    mockKv.clear();
    expect(await encryptedStorage.getItem('k')).toBeNull();
  });

  it('bozuk şifreli metin null döner, fırlatmaz', async () => {
    await encryptedStorage.setItem('k', SESSION);
    mockKv.set('k', 'zz-bozuk');
    expect(await encryptedStorage.getItem('k')).toBeNull();
    mockKv.set('k', 'abcdef0123'); // geçerli hex ama çözülünce JSON değil
    expect(await encryptedStorage.getItem('k')).toBeNull();
  });

  it('removeItem iki parçayı da siler', async () => {
    await encryptedStorage.setItem('k', SESSION);
    await encryptedStorage.removeItem('k');
    expect(mockSecure.size).toBe(0);
    expect(mockKv.size).toBe(0);
  });
});

describe('toSecureStoreKey', () => {
  it('yalnız izinli karakter üretir', () => {
    for (const key of ['perde-auth-session', 'sb:abc/xyz token', 'çğ', '']) {
      expect(toSecureStoreKey(key)).toMatch(/^[A-Za-z0-9._-]+$/);
    }
  });

  it('farklı adlar çakışmaz', () => {
    expect(toSecureStoreKey('a b')).not.toBe(toSecureStoreKey('a_b'));
  });
});
