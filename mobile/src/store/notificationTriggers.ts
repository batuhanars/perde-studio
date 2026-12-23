import { AppState } from 'react-native';

import { AUTH_ENABLED } from '../remote/config';
import { useAuthStore } from './authStore';
import { canUseNotifications, useNotificationStore } from './notificationStore';

/**
 * Bildirim çekme zamanları (Tablet N3): oturum hazır olunca, öne gelişte; `notice` sinyali `liveTriggers`ta, liste
 * açılışı ekranda. Çıkışta (oturum kapanınca) liste temizlenir. Periyodik sorgu yok.
 */
export function startNotificationTriggers(): () => void {
  if (!AUTH_ENABLED) return () => {};

  const run = () => {
    void useNotificationStore.getState().refresh();
  };

  let wasEligible = canUseNotifications();
  if (wasEligible) run();
  const unsubscribeAuth = useAuthStore.subscribe((state, previous) => {
    if (state.phase === 'signedOut' && previous.phase !== 'signedOut') useNotificationStore.getState().clear();
    const eligible = canUseNotifications();
    if (eligible && !wasEligible) run();
    wasEligible = eligible;
  });

  let previousApp = AppState.currentState;
  const appState = AppState.addEventListener('change', (next) => {
    if (previousApp !== 'active' && next === 'active') run();
    previousApp = next;
  });

  return () => {
    unsubscribeAuth();
    appState.remove();
  };
}
