/**
 * Yeni benzersiz kimlik üretir (contract §1; Web S1 §2).
 *
 * `Math.random`, artan sayaç veya dizideki index (index-as-key) kimlik olarak
 * kullanılmaz — bunlar oda/pencere/parça silinip yeniden sıralandığında
 * çakışabilir. Tek meşru kaynak bir UUID üreticisidir.
 *
 * Bu dosya platformsuzdur (`shared/`a taşınır): üretici dışarıdan verilir.
 * Tablet uygulama girişinde yerel kripto modülünün `randomUUID`'sini kaydeder;
 * tarayıcı ve Node'da yapılandırma yoksa `globalThis.crypto.randomUUID` kullanılır.
 */
let configuredGenerator: (() => string) | null = null;

/** Platform kendi UUID üreticisini verir (tablet: yerel kripto modülü). */
export function configureIdGenerator(generator: () => string): void {
  configuredGenerator = generator;
}

export function newId(): string {
  if (configuredGenerator) {
    return configuredGenerator();
  }
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  // Sessiz `undefined` yok: kimlik üretilemiyorsa hata ver (jest.setup.js G1 bulgusu).
  throw new Error('newId: kimlik üreticisi yapılandırılmamış ve globalThis.crypto.randomUUID yok.');
}

/** Yalnız test: yapılandırmayı sıfırlar. */
export function resetIdGeneratorForTests(): void {
  configuredGenerator = null;
}
