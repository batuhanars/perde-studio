import { configureIdGenerator, newId, resetIdGeneratorForTests } from './id';

/**
 * `jest.setup.js` Node'un gerçek `crypto.randomUUID()`'sini üretici olarak
 * yapılandırır. Bozulursa kimlik üreten her yer (oda/pencere/parça)
 * sessizce çakışırdı (G1 bulgusu).
 */
const REAL_CRYPTO = (globalThis as unknown as { crypto: { randomUUID: () => string } }).crypto;

describe('newId', () => {
  const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

  afterEach(() => {
    if (originalCrypto) Object.defineProperty(globalThis, 'crypto', originalCrypto);
    configureIdGenerator(() => REAL_CRYPTO.randomUUID());
  });

  it('ardışık çağrılarda farklı değer döner', () => {
    const a = newId();
    const b = newId();
    const c = newId();

    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('boş veya undefined değer dönmez', () => {
    expect(newId()).toBeTruthy();
  });

  it('yapılandırılmış üreticiyi kullanır', () => {
    configureIdGenerator(() => 'sabit-kimlik');

    expect(newId()).toBe('sabit-kimlik');
  });

  it('yapılandırma yokken globalThis.crypto.randomUUID kullanır', () => {
    resetIdGeneratorForTests();
    Object.defineProperty(globalThis, 'crypto', { value: { randomUUID: () => 'tarayici-kimlik' }, configurable: true });

    expect(newId()).toBe('tarayici-kimlik');
  });

  it('yapılandırma ve crypto yokken hata fırlatır', () => {
    resetIdGeneratorForTests();
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });

    expect(() => newId()).toThrow();
  });
});
