import { View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { subscriptionStripText } from './subscriptionStripText';

/**
 * Yönetici uyarı şeridi (Kimlik K2, contract §7.4): yalnız `access.kind ===
 * 'warning'` iken, `AppShell` içerik alanının üstünde. Kapatma düğmesi yok;
 * kehribar ton mevcut `eksik-*` token'larından (`WarningStrip` ile aynı dil).
 * Anahtar kapalıyken `access` hep `null`, şerit hiç çizilmez.
 */
export function SubscriptionStrip() {
  const access = useAuthStore((state) => state.access);
  if (access === null || access.kind !== 'warning') return null;
  return (
    <View className="border-b border-eksik-border bg-eksik-bg-alt px-5 py-2" accessibilityRole="alert">
      <AppText variant="body" className="font-sans-semibold text-[15px] text-eksik-dark">
        {subscriptionStripText(access.daysLeft)}
      </AppText>
    </View>
  );
}
