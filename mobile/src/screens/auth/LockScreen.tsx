import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useAuthStore } from '../../store/authStore';
import { TOUCH } from '../../theme/layout';
import { LOCK_TEXT } from './authTexts';

/**
 * Kilit ekranı (Kimlik K2, contract §7.3): tek metin, tek düğme. Link, numara,
 * site, fiyat yok (CLAUDE.md kural 6). "Yeniden Dene" durumu sunucudan yeniler;
 * ödeme onaylanınca uygulamayı kapatıp açmak gerekmez. Veri silinmez, yalnız
 * erişim kapalıdır.
 */
export function LockScreen() {
  const refresh = useAuthStore((state) => state.refresh);
  const [busy, setBusy] = useState(false);

  async function handleRetry() {
    if (busy) return;
    setBusy(true);
    try {
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-page px-8">
      <AppText variant="title" className="text-center text-[22px]">
        {LOCK_TEXT}
      </AppText>
      <Pressable
        onPress={handleRetry}
        disabled={busy}
        accessibilityLabel="Yeniden Dene"
        className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-8"
        style={{ minHeight: TOUCH.buttonMin, opacity: busy ? 0.5 : 1 }}
      >
        {busy && <ActivityIndicator color="#FFFFFF" />}
        <AppText variant="body" className="font-sans-bold text-[17px] text-white">
          Yeniden Dene
        </AppText>
      </Pressable>
    </View>
  );
}
