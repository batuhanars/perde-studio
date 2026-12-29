import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ReadOnlyFreeze } from '../../components/shared/ReadOnlyFreeze';
import { useKeyboardReveal } from '../../components/shared/useKeyboardReveal';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { AccountCard } from './AccountCard';
import { AllowanceCard } from './AllowanceCard';
import { ContractClausesCard } from './ContractClausesCard';
import { NotificationsCard } from './NotificationsCard';
import { PushSwitch } from '../notifications/PushSwitch';
import { PleatTypesCard } from './PleatTypesCard';
import { VariantTypesCard } from './VariantTypesCard';
import { DrawingSettingsCard } from './DrawingSettingsCard';
import { QuantityRulesCard } from './QuantityRulesCard';
import { ReportPinCard } from './ReportPinCard';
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
        {/* Salt okunur hesap (W5b): ayar sekmeleri okunur, değişmez; Hesap sekmesi (parola, çıkış) açık kalır. */}
        {selected === 'pleat' && <ReadOnlyFreeze><PleatTypesCard /></ReadOnlyFreeze>}
        {selected === 'variants' && <ReadOnlyFreeze><VariantTypesCard /></ReadOnlyFreeze>}
        {selected === 'allowance' && (
          <ReadOnlyFreeze>
            <View className="gap-[18px]">
              <AllowanceCard />
              <QuantityRulesCard />
              <DrawingSettingsCard />
            </View>
          </ReadOnlyFreeze>
        )}
        {selected === 'contract' && <ReadOnlyFreeze><ContractClausesCard /></ReadOnlyFreeze>}
        {selected === 'notifications' && (
          // Anahtar cihaz ayarıdır, veri yazmaz: salt okunur hesapta da açık.
          <View className="gap-[18px]">
            <PushSwitch />
            <ReadOnlyFreeze><NotificationsCard /></ReadOnlyFreeze>
          </View>
        )}
        {selected === 'account' && (
          <View className="gap-[18px]">
            <ReportPinCard />
            <AccountCard />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
