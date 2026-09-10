import { newId } from './id';

/**
 * jest-expo'nun `expo-crypto` taklidi varsayılan olarak `randomUUID()`'yi
 * boş gövdeli bırakıyor (her çağrıda `undefined`). `jest.setup.js` bunu
 * Node'un gerçek `crypto.randomUUID()`'siyle değiştiriyor. Bu test o
 * değişikliğin yerinde durduğunu doğrular — bozulursa taklit geri gelmiş
 * demektir ve kimlik üreten her yer (oda/pencere/parça) yeniden sessizce
 * çakışır.
 */
describe('newId', () => {
  it('ardışık çağrılarda farklı değer döner', () => {
    const a = newId();
    const b = newId();
    const c = newId();

    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('boş veya undefined değer dönmez', () => {
    expect(newId()).toBeTruthy();
  });
});
