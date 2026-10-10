import { ScrollView, View } from 'react-native';

import { ScreenTopBar } from '../shell/ScreenTopBar';
import { AllowanceCard } from './AllowanceCard';
import { PleatTypesCard } from './PleatTypesCard';

/**
 * Ayarlar ekranı (Fiyat contract §5c): yalnız iki kart, "Pile Türleri" ve
 * "Kumaş Payı". Firma / personel / sözleşme kartları çizilmez (kapsam dışı).
 * Kartlar yan yana, ekran daraldıkça kendi içinde küçülür (oran, piksel yok).
 */
export function SettingsScreen() {
  return (
    <View className="flex-1">
      <ScreenTopBar title="Ayarlar" />
      <ScrollView contentContainerClassName="px-6 py-[22px]">
        <View className="flex-row items-start gap-[18px]">
          <PleatTypesCard />
          <AllowanceCard />
        </View>
      </ScrollView>
    </View>
  );
}
