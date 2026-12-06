import { View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { subscriptionStripFor } from './subscriptionStripText';

/**
 * Abonelik şeridi (Kimlik K2, contract §7.4; Tablet W5b §3): `AppShell` içerik alanının üstünde. Bitime 0..6 gün
 * (owner), tolerans (grace, yalnız owner) ve salt okunur (herkes) durumlarında; metin ve kime gösterileceği
 * `subscriptionStripFor`da. Kapatma düğmesi yok;
 * kehribar ton mevcut `eksik-*` token'larından (`WarningStrip` ile aynı dil).
 * Anahtar kapalıyken `access` hep `null`, şerit hiç çizilmez.
 */
export function SubscriptionStrip() {
  const access = useAuthStore((state) => state.access);
  const role = useAuthStore((state) => state.status?.role ?? null);
  const text = subscriptionStripFor(access, role);
  if (text === null) return null;
  return (
    <View className="border-b border-eksik-border bg-eksik-bg-alt px-5 py-2" accessibilityRole="alert">
      <AppText variant="body" className="font-sans-semibold text-[15px] text-eksik-dark">
        {text}
      </AppText>
    </View>
  );
}
