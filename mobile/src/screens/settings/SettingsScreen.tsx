import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useKeyboardReveal } from '../../components/shared/useKeyboardReveal';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { AccountCard } from './AccountCard';
import { AllowanceCard } from './AllowanceCard';
import { ContractClausesCard } from './ContractClausesCard';
import { NotificationsCard } from './NotificationsCard';
import { PleatTypesCard } from './PleatTypesCard';
import { VariantTypesCard } from './VariantTypesCard';
import { DrawingSettingsCard } from './DrawingSettingsCard';
import { QuantityRulesCard } from './QuantityRulesCard';
import { ShopInfoCard } from './ShopInfoCard';
import { SettingsTabs } from './SettingsTabs';
import { resolveSettingsTab, type SettingsTabId } from './settingsTabList';

/**
 * Ayarlar ekranı (PDF Belge B-l): üstte tam genişlik "Firma Bilgileri" kartı,
 * kartın içinde sekme çubuğu ("Pile Türleri" · "Türler" · "Kumaş Payı" · "Sözleşme Metni" · "Bildirimler"), kartın altında
 * seçili sekmenin içeriği. Varsayılan sekme Pile Türleri; `?tab=allowance`
 * Kumaş Payı'nı açar, bilinmeyen değer (`?tab=shop` dahil) varsayılana düşer.
 * Sekme durumu yalnız ekran durumudur, saklanmaz. Personel sekmesi çizilmez
 * (kapsam dışı).
 */
export function SettingsScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [selected, setSelected] = useState<SettingsTabId>(() => resolveSettingsTab(tab));
  // Klavye açılınca odaklanan alan (Türler tutar/ad kutuları) klavyenin üstünde kalır (Revize AN6/29).
  const { keyboardHeight, scrollProps } = useKeyboardReveal();

  return (
    <View className="flex-1" style={{ paddingBottom: keyboardHeight }}>
      <ScreenTopBar title="Ayarlar" />
      <ScrollView {...scrollProps} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-[18px] px-6 py-[22px]">
        <ShopInfoCard>
          <SettingsTabs selected={selected} onSelect={setSelected} />
        </ShopInfoCard>
        {selected === 'pleat' && <PleatTypesCard />}
        {selected === 'variants' && <VariantTypesCard />}
        {selected === 'allowance' && <AllowanceCard />}
        {selected === 'allowance' && <QuantityRulesCard />}
        {selected === 'allowance' && <DrawingSettingsCard />}
        {selected === 'contract' && <ContractClausesCard />}
        {selected === 'notifications' && <NotificationsCard />}
        {selected === 'account' && <AccountCard />}
      </ScrollView>
    </View>
  );
}
