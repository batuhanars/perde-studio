import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

/** Şerit yüksekliği (contract §7b: aynı üst şerit ölçüsü, `CustomersTopBar` ile birebir). */
const TOP_BAR_HEIGHT = 76;

interface CustomerDetailTopBarProps {
  customerName: string;
  onBack: () => void;
}

/**
 * Müşteri detay üst şeridi (Sipariş Akışı Tur 1b, contract §7b). Solda geri
 * düğmesi + müşteri adı.
 *
 * **"+ Yeni Sipariş" Tur 1b'de ÇİZİLMEZ** (contract §3'ün Tur 1b sınırı):
 * `Order` tipi Tur 1c'de geliyor, şimdi çizilirse bir tur boyunca ölü düğme
 * olurdu (§2 madde 4'ün gerekçesiyle aynı) — `CustomersTopBar`in "+ Yeni
 * Müşteri"sinin karşılığı BİLEREK yok.
 */
export function CustomerDetailTopBar({ customerName, onBack }: CustomerDetailTopBarProps) {
  return (
    <View
      className="flex-row items-center gap-4 border-b border-line bg-white px-6"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <Pressable
        onPress={onBack}
        accessibilityLabel="Geri"
        className="items-center justify-center rounded-xl border border-line bg-surface-raised"
        style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
      </Pressable>

      <AppText
        variant="body"
        className="flex-1 font-sans-bold text-[26px] text-text"
        style={{ letterSpacing: -0.26 }}
        numberOfLines={1}
      >
        {customerName}
      </AppText>
    </View>
  );
}
