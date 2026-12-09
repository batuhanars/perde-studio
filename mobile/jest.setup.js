/**
 * jest-expo, `expo-crypto`'nun native `randomUUID()`'sini boş gövdeli bir
 * taklitle değiştiriyor (`node_modules/expo-crypto/mocks/ExpoCrypto.ts`:
 * `randomUUID(): any {}`) — bu, HER ÇAĞRIDA `undefined` döner demek. Cihazda
 * native kripto çalıştığı için üretim kodu sağlam, ama test ortamında
 * `newId()` hep aynı (undefined) değeri üretiyordu; kimlik üreten her kodun
 * testi bu yüzden sessizce yanıltıcıydı (G1 denetimi, madde 3 — üç oda
 * ekleyip birini silince hepsi aynı id'yi taşıdığından `filter` üçünü de
 * sildi).
 *
 * Düzeltme: `expo-crypto`'yu burada Node'un GERÇEK `crypto.randomUUID()`'si
 * ile değiştiriyoruz — başka bir uuid paketi kurmadan. `package.json`daki
 * `jest.setupFiles` bu dosyayı her test dosyasından önce, dolayısıyla test
 * kodu `expo-crypto`'yu import etmeden önce çalıştırır.
 */
// `require` doğrudan fabrika fonksiyonunun içinde çağrılıyor: babel-jest'in
// mock-hoisting koruması, fabrika kapanışının dış kapsamdaki değişkenlere
// (üstte tanımlanacak bir `const`'a) erişmesine izin vermiyor.
jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// Platformsuz `lib/id.ts` üreticiyi dışarıdan alır (Web S1 §2): testte Node'un gerçek UUID'si.
require('../shared/lib/id').configureIdGenerator(() => require('node:crypto').randomUUID());
