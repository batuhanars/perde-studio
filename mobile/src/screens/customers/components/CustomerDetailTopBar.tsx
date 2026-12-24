import { View } from 'react-native';

import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { NotificationBell } from '../../notifications/NotificationBell';

/** Şerit yüksekliği (contract §7b: aynı üst şerit ölçüsü, `ScreenTopBar` ile birebir). */
const TOP_BAR_HEIGHT = 76;

interface CustomerDetailTopBarProps {
  customerName: string;
  onBack: () => void;
}

/**
 * Müşteri detay üst şeridi (Sipariş Akışı Tur 1b/1c, contract §7b). Solda
 * geri düğmesi + müşteri adı, sağda bildirim zili; "+ Yeni İş" işler bölümündedir.
 *
 * **Geri düğmesi** artık `BackButton` (`src/components/shared/`, Tur 2b
 * promosyonu) — ölçü ekranının `TopBar`ıyla birebir aynı görsel dil, aynı
 * bileşen.
 */
export function CustomerDetailTopBar({ customerName, onBack }: CustomerDetailTopBarProps) {
  return (
    <View
      className="flex-row items-center gap-4 border-b border-line bg-white px-6"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <BackButton onPress={onBack} />

      <AppText
        variant="body"
        className="flex-1 font-sans-bold text-[26px] text-text"
        style={{ letterSpacing: -0.26 }}
        numberOfLines={1}
      >
        {customerName}
      </AppText>

      <NotificationBell />
    </View>
  );
}
