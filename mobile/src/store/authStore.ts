import { create } from 'zustand';

import { type AccessResult, type AccountStatus, estimateServerNow, evaluateAccess } from '../domain/accountAccess';
import { fetchAccountStatus } from '../remote/accountStatus';
import { getStoredEmail, hasStoredSession, onSignedOut, signIn as remoteSignIn, signOutLocal, updatePassword } from '../remote/auth';
import { AUTH_ENABLED, isRemoteConfigured } from '../remote/config';
import { type RemoteError, toRemoteFailure } from '../remote/errors';
import {
  bumpClockHighWater,
  resetClockHighWater,
  clearCachedStatus,
  readBoundCompanyId,
  readCachedStatus,
  writeBoundCompanyId,
  writeCachedStatus,
} from './authCache';

/**
 * Auth store (Kimlik K2, contract §5.2). Ekranlar Supabase'i değil yalnız bunu
 * bilir. Anahtar kapalıyken (`AUTH_ENABLED = false`) hiçbir eylem uzak modüle
 * ya da depoya dokunmaz.
 */
export type AuthPhase = 'checking' | 'signedOut' | 'ready' | 'configError';

export type SignInError = 'invalid_credentials' | 'network' | 'no_company' | 'other_company' | 'unknown';
export type SignInResult = { ok: true } | { ok: false; error: SignInError };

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
  /** Başarıda `null`, hatada `RemoteError`. */
  changePassword: (next: string) => Promise<RemoteError | null>;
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
  }

  async function loadEmail(): Promise<void> {
    set({ email: await getStoredEmail() });
  }

  function applySignedOut(): void {
    clearCachedStatus(); // boundCompanyId bilinçli olarak kalır
    set({ phase: 'signedOut', status: null, access: null, email: null });
  }

  async function runRefresh(): Promise<void> {
    const clock = bumpClockHighWater(Date.now());
    if (!(await hasStoredSession())) {
      applySignedOut();
      return;
    }
    try {
      const status = await fetchAccountStatus();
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
      set({
        status: cached.status,
        access: accessFrom(cached.status, cached.deviceNowAtFetch, clock),
        phase: 'ready',
      });
      void loadEmail();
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
