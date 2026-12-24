import { Pressable, View } from 'react-native';

import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useAccountReadOnly } from '../../../store/authStore';
import { NotificationBell } from '../../notifications/NotificationBell';
import { TOUCH } from '../../../theme/layout';

/** Şerit yüksekliği (contract §7b: aynı üst şerit ölçüsü, `CustomersTopBar` ile birebir). */
const TOP_BAR_HEIGHT = 76;

interface CustomerDetailTopBarProps {
  customerName: string;
  onBack: () => void;
  /**
   * "+ Yeni Sipariş" (Sipariş Akışı Tur 1c-2, contract §7b/§7c). Tur 1b'de
   * bilerek yoktu (`Order` tipi henüz gelmemişti); şimdi geldi.
   * **`undefined` ise düğme çizilmez** — `CustomerDetailScreen`in "müşteri
   * bulunamadı" sınır durumunda sipariş oluşturmanın bir karşılığı yok.
   */
  onAddOrder?: () => void;
}

/**
 * Müşteri detay üst şeridi (Sipariş Akışı Tur 1b/1c, contract §7b). Solda
 * geri düğmesi + müşteri adı, sağda "+ Yeni Sipariş" (listedeki "+ Yeni
 * Müşteri" düğmesiyle AYNI ölçüler: yükseklik, köşe, gölge — contract §7b).
 *
 * **Geri düğmesi** artık `BackButton` (`src/components/shared/`, Tur 2b
 * promosyonu) — ölçü ekranının `TopBar`ıyla birebir aynı görsel dil, aynı
 * bileşen.
 */
export function CustomerDetailTopBar({ customerName, onBack, onAddOrder }: CustomerDetailTopBarProps) {
  const readOnly = useAccountReadOnly(); // salt okunur hesap: "Yeni Sipariş" yok (W5b)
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

      {onAddOrder && !readOnly && (
        <Pressable
          onPress={onAddOrder}
          accessibilityLabel="Yeni İş"
          className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6"
          style={{
            minHeight: TOUCH.buttonMin,
            maxHeight: TOUCH.buttonMax,
            // Tasarımın kendi düğme dili, `CustomersTopBar`in "+ Yeni
            // Müşteri"siyle birebir aynı (contract §7b: "aynı ölçüler").
            shadowColor: '#11243B',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: 2,
          }}
        >
          <MaterialIcons name="add" size={20} className="text-white" />
          <AppText variant="body" className="font-sans-bold text-[17px] text-white">
            Yeni İş
          </AppText>
        </Pressable>
      )}
      <NotificationBell />
    </View>
  );
}
