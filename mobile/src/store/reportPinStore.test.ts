const mockDepo = new Map<string, string>();
let mockReadFails = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => {
    if (mockReadFails) throw new Error('keystore');
    return mockDepo.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => void mockDepo.set(key, value),
  deleteItemAsync: async (key: string) => void mockDepo.delete(key),
}));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, text: string) => require('node:crypto').createHash('sha256').update(text).digest('hex'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

import { isValidPin, MAX_PIN_ATTEMPTS, PIN_WAIT_MS, useReportPinStore } from './reportPinStore';

const store = () => useReportPinStore.getState();

beforeEach(() => {
  mockDepo.clear();
  mockReadFails = false;
  useReportPinStore.setState({ status: 'loading', failures: 0, waitUntil: 0 });
});
afterEach(() => jest.restoreAllMocks());

describe('reportPinStore', () => {
  it('yalnız 4 rakam geçerli', () => {
    expect(['1234', '0000'].every(isValidPin)).toBe(true);
    expect(['', '123', '12345', '12a4'].some(isValidPin)).toBe(false);
  });

  it('PIN yokken kapalı; konunca açık ve yeniden açılışta da açık', async () => {
    await store().load();
    expect(store().status).toBe('off');
    await store().setPin('0427');
    expect(store().status).toBe('on');
    useReportPinStore.setState({ status: 'loading' });
    await store().load();
    expect(store().status).toBe('on');
    expect(await store().verify('0427')).toBe('ok');
    expect(await store().verify('0428')).toBe('wrong');
  });

  it('PIN düz metin saklanmaz', async () => {
    await store().setPin('0427');
    expect([...mockDepo.values()].join()).not.toContain(':0427');
    expect(Object.keys(JSON.parse([...mockDepo.values()][0]))).toEqual(['salt', 'hash']);
  });

  it('art arda yanlışta bekletir; beklerken doğru PIN de geçmez, süre dolunca geçer', async () => {
    await store().setPin('0427');
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    for (let i = 1; i < MAX_PIN_ATTEMPTS; i += 1) expect(await store().verify('9999')).toBe('wrong');
    expect(await store().verify('9999')).toBe('wait');
    expect(await store().verify('0427')).toBe('wait');
    now.mockReturnValue(1_000 + PIN_WAIT_MS);
    expect(await store().verify('0427')).toBe('ok');
  });

  it('kaldırınca kapanır', async () => {
    await store().setPin('0427');
    await store().clear();
    expect(store().status).toBe('off');
    expect(mockDepo.size).toBe(0);
  });

  it('depo okunamazsa açık sayılır (rapor kendiliğinden açılmaz)', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockReadFails = true;
    await store().load();
    expect(store().status).toBe('on');
    expect(await store().verify('0427')).toBe('wrong');
  });
});
