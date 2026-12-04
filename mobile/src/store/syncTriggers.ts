import { AppState } from 'react-native';

import { onPersisted } from '../persistence/startPersistence';
import { AUTH_ENABLED } from '../remote/config';
import { useAuthStore } from './authStore';
import { isSyncEligible, useSyncStore } from './syncStore';

/**
 * Senkron tetikleyicileri (Senkron K4b-3, contract §5.5): açılışta (oturum hazır olunca), öne gelişte ve her
 * yazımdan 5 sn sonra `syncNow()`. Zamanlayıcı yok: arka plan işi, periyodik tur yok; 5 sn yalnız yazım
 * ardından ağ işini toplamak için (sorgu kuralı: debounce yalnız ağda). Yazım olunca bekleyen sayaçları HEMEN
 * yerelden tazelenir (K5-4; rail 5 sn boyunca eski kalmasın). Anahtar kapalıyken hiçbir şey kurulmaz.
 * `initialSyncDone` denetimi motorda (`runTurn`): ilk eşitleme yapılmadıkça normal tur çalışmaz.
 */
export const WRITE_DEBOUNCE_MS = 5000;

export function startSyncTriggers(): () => void {
  if (!AUTH_ENABLED) return () => {};

  const run = () => {
    void useSyncStore.getState().syncNow();
  };

  // Açılış: oturum hazır (ve kilitli değil) olduğu an; zaten hazırsa hemen.
  let wasEligible = isSyncEligible();
  if (wasEligible) run();
  const unsubscribeAuth = useAuthStore.subscribe(() => {
    const eligible = isSyncEligible();
    if (eligible && !wasEligible) run();
    wasEligible = eligible;
  });

  // Öne geliş.
  let previous = AppState.currentState;
  const appState = AppState.addEventListener('change', (next) => {
    if (previous !== 'active' && next === 'active') run();
    previous = next;
  });

  // Yazımdan 5 sn sonra (son yazımdan itibaren).
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribePersisted = onPersisted(() => {
    if (!isSyncEligible()) return;
    // Rail "Gönderildi" diye eski kalmasın (K5-4): yerel sayaç yazımla birlikte tazelenir (ağ yok, debounce yok).
    useSyncStore.getState().refreshPending();
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      run();
    }, WRITE_DEBOUNCE_MS);
  });

  return () => {
    unsubscribeAuth();
    appState.remove();
    unsubscribePersisted();
    if (timer !== null) clearTimeout(timer);
  };
}
