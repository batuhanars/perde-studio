import { useEffect } from 'react';
import { AppState } from 'react-native';

import { AUTH_ENABLED } from '../remote/config';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { releaseBeforeSignOut, usePushStore } from '../store/pushStore';
import { listenPushReceived } from './pushDevice';

/**
 * Anlık bildirim kaydının zamanları (§6g): açılış, öne geliş, oturumun hazır olması. Oturum beklenmedik kapanırsa
 * cihaz kaydı bırakılır. Uygulama açıkken bildirim gelince zil sayısı yenilenir.
 */
export function usePushSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !AUTH_ENABLED) return;
    const run = () => void usePushStore.getState().sync();
    run();
    const stopReceived = listenPushReceived(() => void useNotificationStore.getState().refresh());
    const stopAuth = useAuthStore.subscribe((state, previous) => {
      if (state.phase === previous.phase) return;
      if (state.phase === 'ready') run();
      if (state.phase === 'signedOut') void releaseBeforeSignOut();
    });
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') run();
    });
    return () => {
      stopReceived();
      stopAuth();
      appState.remove();
    };
  }, [enabled]);
}
