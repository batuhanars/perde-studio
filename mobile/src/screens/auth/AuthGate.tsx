import { type ReactNode, useEffect } from 'react';
import { AppState, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { AUTH_ENABLED } from '../../remote/config';
import { useAuthStore } from '../../store/authStore';
import { startEditHoldTriggers } from '../../store/editHoldTriggers';
import { startLiveTriggers } from '../../store/liveTriggers';
import { startNotificationTriggers } from '../../store/notificationTriggers';
import { startNetworkTriggers } from '../../store/networkTriggers';
import { startSyncTriggers } from '../../store/syncTriggers';
import { CONFIG_ERROR_TEXT } from './authTexts';
import { LockScreen } from './LockScreen';
import { LoginScreen } from './LoginScreen';

/**
 * Kök kapı (Kimlik K2, contract §7.1): giriş · kilit · uygulama. `AUTH_ENABLED`
 * kapalıyken çocukları olduğu gibi döner ve hiçbir şey çalıştırmaz (bugünkü
 * davranış). Durum açılışta ve AppState arka plan → öne geçişte yenilenir;
 * zamanlayıcı yok, kilit oturum ortasında inmez.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  if (!AUTH_ENABLED) return <>{children}</>;
  return <ActiveGate>{children}</ActiveGate>;
}

function ActiveGate({ children }: { children: ReactNode }) {
  const phase = useAuthStore((state) => state.phase);
  const access = useAuthStore((state) => state.access);

  useEffect(() => {
    void useAuthStore.getState().bootstrap();
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      if (previous !== 'active' && next === 'active') void useAuthStore.getState().refresh();
      previous = next;
    });
    // Senkron tetikleyicileri (K4b-3): açılış, öne geliş, yazımdan sonra. Ekran yok.
    const stopSync = startSyncTriggers();
    // İnternet dönünce eşitleme: bekleyen kayıtlar kendiliğinden gider.
    const stopNetwork = startNetworkTriggers();
    // Düzenleme tutuşu tetikleyicileri (Web D1): sipariş açılınca, öne gelişte, eşitleme sonrası.
    const stopEditHolds = startEditHoldTriggers();
    // Canlı yenileme (Tablet Canlı B2): uygulama öndeyken başka cihazdaki değişiklik kendiliğinden gelir.
    const stopLive = startLiveTriggers();
    // Bildirim listesi (Tablet N3): oturum hazır, öne geliş; çıkışta temizlenir.
    const stopNotifications = startNotificationTriggers();
    return () => {
      subscription.remove();
      stopSync();
      stopNetwork();
      stopEditHolds();
      stopLive();
      stopNotifications();
    };
  }, []);

  if (phase === 'checking') return <View className="flex-1 bg-page" />;
  if (phase === 'configError') {
    return (
      <View className="flex-1 items-center justify-center bg-page px-8">
        <AppText variant="title">{CONFIG_ERROR_TEXT}</AppText>
      </View>
    );
  }
  if (phase === 'signedOut') return <LoginScreen />;
  if (access?.kind === 'locked') return <LockScreen />;
  return <>{children}</>;
}
