import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';

/**
 * Sipariş bölümü (Sipariş Akışı Tur 1b, contract §7b — Tur 1b sınırıyla
 * budandı, §3): yalnız başlık ("Siparişler · 0") ve boş durum metni.
 *
 * **"+ Yeni Sipariş" ÇİZİLMEZ** (`Order` tipi Tur 1c'de geliyor, şimdi
 * çizilirse bir tur boyunca ölü düğme olurdu). **"Son sipariş" tarihi de
 * yok** — contract'ın tam sürümü (§7b) sipariş varken bunu gösteriyor, Tur
 * 1b'de TÜM müşteriler 0 siparişli olduğu için hiç gösterilecek bir hâli yok.
 */
export function CustomerOrdersSection() {
  return (
    <View className="gap-3 px-6 pb-8 pt-6">
      <AppText variant="label" className="font-sans-bold">
        Siparişler · 0
      </AppText>

      <View className="items-center justify-center rounded-[14px] border border-line-softer bg-white py-10">
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Bu müşterinin siparişi yok.
        </AppText>
      </View>
    </View>
  );
}
