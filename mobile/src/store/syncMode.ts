import { AUTH_ENABLED } from '../remote/config';
import { useAuthStore, type AuthPhase } from './authStore';

/**
 * Senkron modu (Senkron K4c, contract §1): anahtar açık VE oturum hazır. Bu modda "Senkron" rail satırı, senkron
 * şeridi ve paneli yedek ekranlarının yerini alır; değilse bugünkü yedek ekranları aynen.
 */
export function isSyncMode(input: { authEnabled: boolean; phase: AuthPhase }): boolean {
  return input.authEnabled && input.phase === 'ready';
}

export function useSyncMode(): boolean {
  const phase = useAuthStore((state) => state.phase);
  return isSyncMode({ authEnabled: AUTH_ENABLED, phase });
}
