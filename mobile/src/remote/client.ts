import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { encryptedStorage } from './encryptedStorage';

/** Oturumun `encryptedStorage`'taki anahtarı (Supabase varsayılanı proje adresinden türer; sabitliyoruz). */
export const AUTH_STORAGE_KEY = 'perde-auth-session';

let client: SupabaseClient | null = null;

/**
 * Tek Supabase istemcisi (Kimlik K2, contract §4.2). Tembel: ilk çağrıda
 * oluşur, derleme anahtarı kapalıyken hiç çağrılmaz. AppState `active` →
 * otomatik yenileme başlar, diğerlerinde durur (Supabase RN belgesi).
 */
export function getClient(): SupabaseClient {
  if (client) return client;
  // Polyfill genel `URL`'yi değiştirir: anahtar kapalıyken uygulamanın global'leri
  // bugünküyle aynı kalsın diye yalnız istemci ilk kurulurken yüklenir.
  require('react-native-url-polyfill/auto');
  const created = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      storage: encryptedStorage,
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void created.auth.startAutoRefresh();
    else void created.auth.stopAutoRefresh();
  });
  if (AppState.currentState === 'active') void created.auth.startAutoRefresh();
  client = created;
  return created;
}
