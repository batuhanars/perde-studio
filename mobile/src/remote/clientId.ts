import KvStore from 'expo-sqlite/kv-store';

import { newId } from '@shared/lib/id';

/**
 * Bu tabletin istemci kimliği (Web D1 §2a): ilk kullanımda rastgele UUID, cihazda kalıcı. Çıkış Yap silmez
 * (`clearSyncCache` bu anahtara dokunmaz): aynı cihaz aynı kimlikle tutuşunu geri alır. Düzenleme tutuşu ve
 * `sync_push` yükü bunu kullanır. Yalnız `remote/` modülü okur.
 */
export const CLIENT_ID_KEY = 'perde.sync.clientId';

let cached: string | null = null;

export function getClientId(): string {
  if (cached !== null) return cached;
  let stored: string | null = null;
  try {
    stored = KvStore.getItemSync(CLIENT_ID_KEY);
  } catch {
    // okunamayan depo: aşağıda yeni kimlik üretilir
  }
  if (stored === null || stored === '') {
    stored = newId();
    try {
      KvStore.setItemSync(CLIENT_ID_KEY, stored);
    } catch {
      // yazılamazsa kimlik bu oturumda geçerli kalır
    }
  }
  cached = stored;
  return stored;
}

/** YALNIZ testler. */
export function resetClientIdCacheForTests(): void {
  cached = null;
}
