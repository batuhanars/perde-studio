import * as aesjs from 'aes-js';
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import KvStore from 'expo-sqlite/kv-store';

/**
 * Şifreli oturum deposu (Kimlik K2, contract §4.1): Supabase'in belgelediği
 * "LargeSecureStore" deseni. Oturum JSON'u `aes-js` CTR ile şifrelenir, şifreli
 * metin (hex) `expo-sqlite/kv-store`'a, 32 baytlık anahtar (hex) `expo-secure-store`'a
 * (Android Keystore) yazılır. Yerel `perde.db`'den ayrıdır; yedek oturumu içermez.
 *
 * `getItem` hiçbir koşulda fırlatmaz: parça eksikse (Google yedeğinden geri
 * yükleme: kv-store gelir, Keystore anahtarı gelmez) ya da çözme/ayrıştırma
 * bozuksa `null` döner, kullanıcı yeniden giriş yapar.
 */

const SAFE_KEY = /^[A-Za-z0-9._-]+$/;
const HEX = /^[0-9a-f]*$/i;

/** secure-store anahtar adları yalnız `[A-Za-z0-9._-]`; uymayan ad hex'e çevrilir. */
export function toSecureStoreKey(key: string): string {
  if (SAFE_KEY.test(key)) return `perde.s.${key}`;
  return `perde.h.${aesjs.utils.hex.fromBytes(aesjs.utils.utf8.toBytes(key))}`;
}

function encrypt(plain: string, keyBytes: Uint8Array): string {
  const cipher = new aesjs.ModeOfOperation.ctr(keyBytes, new aesjs.Counter(1));
  return aesjs.utils.hex.fromBytes(cipher.encrypt(aesjs.utils.utf8.toBytes(plain)));
}

function decrypt(cipherHex: string, keyBytes: Uint8Array): string {
  const cipher = new aesjs.ModeOfOperation.ctr(keyBytes, new aesjs.Counter(1));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(cipherHex)));
}

export const encryptedStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const keyHex = await SecureStore.getItemAsync(toSecureStoreKey(key));
      const cipherHex = await KvStore.getItem(key);
      if (!keyHex || !cipherHex) return null;
      if (!HEX.test(keyHex) || keyHex.length !== 64) return null;
      if (!HEX.test(cipherHex) || cipherHex.length % 2 !== 0) return null;
      const plain = decrypt(cipherHex, aesjs.utils.hex.toBytes(keyHex));
      JSON.parse(plain); // bozuk çözme: ayrıştırılamıyorsa oturum yok sayılır
      return plain;
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const keyBytes = getRandomBytes(32);
    await SecureStore.setItemAsync(toSecureStoreKey(key), aesjs.utils.hex.fromBytes(keyBytes));
    await KvStore.setItem(key, encrypt(value, keyBytes));
  },

  async removeItem(key: string): Promise<void> {
    await SecureStore.deleteItemAsync(toSecureStoreKey(key));
    await KvStore.removeItem(key);
  },
};
