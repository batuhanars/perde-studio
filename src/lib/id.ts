import { randomUUID } from 'expo-crypto';

/**
 * Yeni benzersiz kimlik üretir (contract §1).
 *
 * `Math.random`, artan sayaç veya dizideki index (index-as-key) kimlik olarak
 * kullanılmaz — bunlar oda/pencere/parça silinip yeniden sıralandığında
 * çakışabilir. `expo-crypto`'nun `randomUUID()`'si tek meşru kaynak.
 */
export function yeniId(): string {
  return randomUUID();
}
