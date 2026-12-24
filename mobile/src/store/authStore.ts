import { create } from 'zustand';

import { type AccessResult, type AccountStatus, estimateServerNow, evaluateAccess } from '@shared/domain/accountAccess';
import { fetchAccountStatus } from '../remote/accountStatus';
import {
  getStoredEmail,
  hasStoredSession,
  onSignedOut,
  requestPasswordReset as remoteRequestPasswordReset,
  signIn as remoteSignIn,
  signOutLocal,
  updatePassword,
} from '../remote/auth';
import { AUTH_ENABLED, isRemoteConfigured } from '../remote/config';
import { type RemoteError, RemoteFailure, toRemoteFailure } from '../remote/errors';
import { reportDeviceOnce, resetDeviceReport } from '../remote/reportDevice';
import {
  bumpClockHighWater,
  resetClockHighWater,
  type CachedStatus,
  clearBoundCompanyId,
  clearCachedStatus,
  readBoundCompanyId,
  readCachedStatus,
  writeBoundCompanyId,
  writeCachedStatus,
} from './authCache';
import { setReadOnlyMode } from './writeGate';

/**
 * Auth store (Kimlik K2, contract §5.2). Ekranlar Supabase'i değil yalnız bunu
 * bilir. Anahtar kapalıyken (`AUTH_ENABLED = false`) hiçbir eylem uzak modüle
 * ya da depoya dokunmaz.
 */
export type AuthPhase = 'checking' | 'signedOut' | 'ready' | 'configError';

export type SignInError = 'invalid_credentials' | 'network' | 'no_company' | 'other_company' | 'unknown';
export type SignInResult = { ok: true } | { ok: false; error: SignInError };

/** Parola sıfırlama sonucu: `sent` hem "gönderildi" hem "böyle bir hesap yok" demektir (hesap varlığı sızmaz). */
export type PasswordResetResult = 'sent' | 'rate_limited' | 'network' | 'unknown';

interface AuthStore {
  phase: AuthPhase;
  status: AccountStatus | null;
  access: AccessResult | null;
  /** Giriş yapan kullanıcının e-postası (depodan, ağsız); Hesap sekmesi için. */
  email: string | null;
  /** Açılışta bir kez. Anahtar kapalıysa no-op. */
  bootstrap: () => Promise<void>;
  /** Açılış ve öne geliş: durumu yeniler (zamanlayıcı yok). */
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  /** Parolamı unuttum (W5b): oturumsuz çağrılır, durum değiştirmez. */
  requestPasswordReset: (email: string) => Promise<PasswordResetResult>;
  /**
   * Oturumdaki hesabın parolasını sunucuda doğrular (Rapor PIN'i sıfırlama, BO). Doğruysa `null`. Yanlış parola ya da
   * ağ hatası açık oturumu bozmaz; doğru parola aynı kullanıcı için oturumu tazeler.
   */
  verifyPassword: (password: string) => Promise<SignInError | null>;
  /** Başarıda `null`, hatada `RemoteError`. */
  changePassword: (next: string) => Promise<RemoteError | null>;
  /**
   * Çıkışın son adımı (K6): hesap önbelleği ve `boundCompanyId` kalkar, `phase = 'signedOut'` HEMEN (eşzamanlı),
   * sonra yerel oturum kapanır. Engel denetimi ve yerel silme `store/signOut.ts`te; doğrudan çağrılmaz.
   */
  completeSignOut: () => Promise<void>;
}

function accessFrom(status: AccountStatus, deviceNowAtFetch: number, clockHighWater: number): AccessResult {
  const estimated = estimateServerNow({
    serverNowAtFetch: Date.parse(status.serverNow),
    deviceNowAtFetch,
    deviceNow: Date.now(),
    clockHighWater,
  });
  return evaluateAccess(status, estimated);
}

/**
 * Durum çağrısının zaman sınırı (ms). Süresi dolmuş erişim anahtarıyla
 * çevrimdışıyken `rpc` önce oturumu yenilemeye çalışır; auth-js
 * `_refreshAccessToken` geri çekilmeli yeniden denemeyi 30 sn'lik tick süresi
 * dolana kadar sürdürür (GoTrueClient.ts ~4843-4865, AUTO_REFRESH_TICK_DURATION_MS
 * = 30 sn) ve rpc bunu bekler. Sınır dolunca ağ hatası sayılır (önbellek yolu).
 */
const STATUS_TIMEOUT_MS = 8000;

function fetchStatusWithTimeout(): Promise<AccountStatus | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new RemoteFailure('network', 'timeout')), STATUS_TIMEOUT_MS);
    fetchAccountStatus().then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Hesap salt okunur modda mı (Tablet W5b). Ekranlar yazma düğmelerini gizlemek/pasifleştirmek için bakar; asıl kapı store'dadır. */
export function useAccountReadOnly(): boolean {
  return useAuthStore((state) => state.access?.kind === 'readOnly');
}

let unsubscribeSignedOut: (() => void) | null = null;
let inFlight: Promise<void> | null = null;

export const useAuthStore = create<AuthStore>((set, get) => {
  /** Başarılı sunucu cevabını önbelleğe yazar ve `ready` yapar. */
  function applyFresh(status: AccountStatus): void {
    const deviceNowAtFetch = Date.now();
    writeCachedStatus({ status, deviceNowAtFetch });
    const clock = resetClockHighWater(deviceNowAtFetch);
    set({ status, access: accessFrom(status, deviceNowAtFetch, clock), phase: 'ready' });
    void loadEmail();
    // Cihaz bilgisi (Cihaz Bilgisi contract §3): açılış yenilemesi ve girişin ortak noktası; beklenmez, sessiz.
    void reportDeviceOnce();
  }

  async function loadEmail(): Promise<void> {
    set({ email: await getStoredEmail() });
  }

  function applySignedOut(): void {
    clearCachedStatus(); // boundCompanyId kalır: yalnız Çıkış Yap (completeSignOut) siler
    resetDeviceReport();
    set({ phase: 'signedOut', status: null, access: null, email: null });
  }

  /** Önbellekteki durumla `ready` (çevrimdışı yolun aynısı). */
  function applyCached(cached: CachedStatus, clock: number): void {
    set({
      status: cached.status,
      access: accessFrom(cached.status, cached.deviceNowAtFetch, clock),
      phase: 'ready',
    });
    void loadEmail();
  }

  async function runRefresh(): Promise<void> {
    const clock = bumpClockHighWater(Date.now());
    if (!(await hasStoredSession())) {
      applySignedOut();
      return;
    }
    try {
      const status = await fetchStatusWithTimeout();
      if (status === null) {
        // Sunucu açıkça "bu kişi bir firmaya bağlı değil" dedi: oturum anlamsız.
        await signOutLocal();
        applySignedOut();
        return;
      }
      applyFresh(status);
    } catch {
      // Ağ yok ya da sunucu cevap vermedi: oturum düşmez, önbellekle devam (vault §1.9).
      const cached = readCachedStatus();
      if (cached === null) {
        applySignedOut();
        return;
      }
      applyCached(cached, clock);
    }
  }

  return {
    phase: 'checking',
    status: null,
    access: null,
    email: null,

    bootstrap: async () => {
      if (!AUTH_ENABLED) return;
      if (!isRemoteConfigured()) {
        set({ phase: 'configError' });
        return;
      }
      if (unsubscribeSignedOut === null) {
        // Sunucu oturumu reddederse (SIGNED_OUT) kullanıcı dışarı düşer; başka hiçbir durumda.
        unsubscribeSignedOut = onSignedOut(applySignedOut);
      }
      // Önbellek ve kayıtlı oturum varsa ağı BEKLEMEDEN açılır; durum arka planda
      // yenilenir (kilit/şerit gerekirse sonradan iner). Yoksa sonucu bekler.
      const cached = readCachedStatus();
      if (cached !== null && (await hasStoredSession())) {
        applyCached(cached, bumpClockHighWater(Date.now()));
        void get().refresh();
        return;
      }
      await get().refresh();
    },

    refresh: async () => {
      if (!AUTH_ENABLED) return;
      if (inFlight === null) {
        inFlight = runRefresh().finally(() => {
          inFlight = null;
        });
      }
      await inFlight;
    },

    signIn: async (email, password) => {
      if (!AUTH_ENABLED) return { ok: false, error: 'unknown' };
      try {
        await remoteSignIn(email, password);
      } catch (error) {
        const kind = toRemoteFailure(error).kind;
        return { ok: false, error: kind === 'invalid_credentials' || kind === 'network' ? kind : 'unknown' };
      }
      let status: AccountStatus | null;
      try {
        status = await fetchAccountStatus();
      } catch (error) {
        await signOutLocal();
        const kind = toRemoteFailure(error).kind;
        return { ok: false, error: kind === 'network' ? 'network' : 'unknown' };
      }
      if (status === null) {
        await signOutLocal();
        return { ok: false, error: 'no_company' };
      }
      const bound = readBoundCompanyId();
      if (bound !== null && bound !== status.companyId) {
        await signOutLocal();
        return { ok: false, error: 'other_company' };
      }
      if (bound === null) writeBoundCompanyId(status.companyId);
      applyFresh(status);
      return { ok: true };
    },

    requestPasswordReset: async (email) => {
      if (!AUTH_ENABLED) return 'unknown';
      try {
        await remoteRequestPasswordReset(email);
        return 'sent';
      } catch (error) {
        const kind = toRemoteFailure(error).kind;
        return kind === 'rate_limited' || kind === 'network' ? kind : 'unknown';
      }
    },

    completeSignOut: async () => {
      if (!AUTH_ENABLED) return;
      clearBoundCompanyId();
      applySignedOut();
      await signOutLocal();
    },

    verifyPassword: async (password) => {
      const email = await getStoredEmail();
      if (!AUTH_ENABLED || email === null) return 'unknown';
      try {
        await remoteSignIn(email, password);
        return null;
      } catch (error) {
        const kind = toRemoteFailure(error).kind;
        return kind === 'invalid_credentials' || kind === 'network' ? kind : 'unknown';
      }
    },

    changePassword: async (next) => {
      try {
        await updatePassword(next);
        return null;
      } catch (error) {
        return toRemoteFailure(error).kind;
      }
    },
  };
});

/**
 * Salt okunur kapı bayrağı erişim durumundan türer (Tablet W5b, contract §2): tek kaynak `access`, ikinci bir yazım
 * yolu yok. Durum yenilenince (açılış, öne geliş, senkron) bayrak kendiliğinden döner, yeniden giriş gerekmez.
 */
useAuthStore.subscribe((state) => setReadOnlyMode(state.access?.kind === 'readOnly'));
