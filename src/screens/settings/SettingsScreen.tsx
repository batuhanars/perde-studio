import { ScrollView, useWindowDimensions, View } from 'react-native';

import { SETTINGS_STACK_BELOW } from '../../theme/layout';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { AllowanceCard } from './AllowanceCard';
import { PleatTypesCard } from './PleatTypesCard';
import { ShopInfoCard } from './ShopInfoCard';

/**
 * Ayarlar ekranı: "Firma Bilgileri" (PDF Belge B-a), "Pile Türleri" ve
 * "Kumaş Payı" (Fiyat contract §5c). Personel / sözleşme kartları çizilmez
 * (kapsam dışı). Geniş ekranda üç kart yan yana; ekran `SETTINGS_STACK_BELOW`
 * altına inince alt alta iner, tek kaydırma alanı olur (oran, piksel yok).
 */
export function SettingsScreen() {
  const { width } = useWindowDimensions();
  const stacked = width < SETTINGS_STACK_BELOW;

  return (
    <View className="flex-1">
      <ScreenTopBar title="Ayarlar" />
      <ScrollView contentContainerClassName="px-6 py-[22px]">
        <View className={stacked ? 'gap-[18px]' : 'flex-row items-start gap-[18px]'}>
          <ShopInfoCard />
          <PleatTypesCard />
          <AllowanceCard />
        </View>
      </ScrollView>
    </View>
  );
}
