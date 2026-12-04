import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { startAppUpdateTriggers, useAppUpdateStore } from '../../store/appUpdateStore';
import { useSyncStore } from '../../store/syncStore';
import { APP_UPDATE_BUTTON_LABEL, appUpdateBannerText } from './appUpdateTexts';

/**
 * Güncelleme bandı (Senkron K5-3): ana kabuğun üstünde, her ekranda (ölçü ekranı dahil). `SyncReminderBar` ile
 * aynı şerit deseni (kehribar zemin, sağda tek düğme). Kapatılamaz. Giriş anahtarından bağımsız. Tetikleyicileri
 * (açılış, öne geliş, `update_required`) kendi mount'unda kurar.
 */
export function AppUpdateBanner() {
  useEffect(() => startAppUpdateTriggers(), []);
  const phase = useAppUpdateStore((state) => state.phase);
  const progress = useAppUpdateStore((state) => state.progress);
  const updateRequired = useSyncStore((state) => state.status === 'update_required');

  const content = appUpdateBannerText(phase, progress, updateRequired);
  if (content === null) return null;

  const onPress = () => {
    const { start, restart } = useAppUpdateStore.getState();
    void (content.action === 'restart' ? restart() : start());
  };

  return (
    <View className="flex-row items-center justify-between border-b border-eksik-border bg-eksik-bg px-6" style={{ height: 56 }}>
      <AppText variant="body" className="flex-1 pr-4 font-sans-semibold text-[15.5px] text-eksik-dark">
        {content.text}
      </AppText>
      {content.action !== null && (
        <Pressable
          onPress={onPress}
          accessibilityLabel={APP_UPDATE_BUTTON_LABEL[content.action]}
          className="justify-center rounded-[10px] bg-primary px-[18px]"
          style={{ height: 44 }}
        >
          <AppText variant="body" className="font-sans-bold text-[15.5px] text-white">
            {APP_UPDATE_BUTTON_LABEL[content.action]}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
