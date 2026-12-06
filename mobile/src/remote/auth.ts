import { AUTH_STORAGE_KEY, getClient } from './client';
import { encryptedStorage } from './encryptedStorage';
import { toRemoteFailure } from './errors';

/**
 * Giriş/oturum işlemleri (Kimlik K2, contract §4). Hata durumunda yalnız
 * `RemoteFailure` fırlatır; Supabase tipleri dışarı sızmaz.
 */

export async function signIn(email: string, password: string): Promise<void> {
  try {
    const { error } = await getClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
  } catch (error) {
    throw toRemoteFailure(error);
  }
}

/**
 * Parola sıfırlama e-postası ister (Tablet W5b §4). Adres kayıtlı olmasa da Supabase başarı döner (hesap varlığı
 * sızmaz); bağlantıyı W2 e-posta şablonu kurar ve web panelin sıfırlama sayfasına gider. Captcha yok (§9.8).
 */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const { error } = await getClient().auth.resetPasswordForEmail(email);
    if (error) throw error;
  } catch (error) {
    // "Kullanıcı yok" başarıyla aynı sayılır: hesap varlığı sızmasın.
    if ((error as { code?: unknown } | null)?.code === 'user_not_found') return;
    throw toRemoteFailure(error);
  }
}

export async function updatePassword(next: string): Promise<void> {
  try {
    const { error } = await getClient().auth.updateUser({ password: next });
    if (error) throw error;
  } catch (error) {
    throw toRemoteFailure(error);
  }
}

/** Yalnız bu cihazdaki oturumu kapatır; hata yutulur (oturum zaten yoksa da sorun değil). */
export async function signOutLocal(): Promise<void> {
  try {
    await getClient().auth.signOut({ scope: 'local' });
  } catch {
    // yerel kapatma başarısızsa çağıran zaten signedOut akışında
  }
}

/**
 * Sunucu oturumu reddedince (`SIGNED_OUT`: geçersiz/iptal edilmiş yenileme
 * anahtarı, ya da yerel çıkış) çağrılır. İnternet yokluğu bu olayı üretmez:
 * auth-js `_callRefreshToken` yalnız `isAuthRetryableFetchError` OLMAYAN
 * hatada oturumu siler (node_modules/@supabase/auth-js/src/GoTrueClient.ts,
 * ~5184-5206). Döndürülen fonksiyon aboneliği bırakır.
 */
export function onSignedOut(callback: () => void): () => void {
  const { data } = getClient().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback();
  });
  return () => data.subscription.unsubscribe();
}

/**
 * Depoda kayıtlı oturum var mı? Ağa çıkmaz: `getSession()` süresi dolmuş
 * erişim anahtarını yenilemeye çalışır ve çevrimdışıyken oturumu `null`
 * gösterebilir; çevrimdışı açılış giriş istememeli (contract §5.2).
 */
export async function hasStoredSession(): Promise<boolean> {
  return (await encryptedStorage.getItem(AUTH_STORAGE_KEY)) !== null;
}

/** Giriş yapmış kullanıcının e-postası (depodan, ağsız). Yoksa `null`. */
export async function getStoredEmail(): Promise<string | null> {
  const raw = await encryptedStorage.getItem(AUTH_STORAGE_KEY);
  if (raw === null) return null;
  try {
    const email = (JSON.parse(raw) as { user?: { email?: unknown } }).user?.email;
    return typeof email === 'string' ? email : null;
  } catch {
    return null;
  }
}
