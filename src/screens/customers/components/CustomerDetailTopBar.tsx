import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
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
 */
export function CustomerDetailTopBar({ customerName, onBack, onAddOrder }: CustomerDetailTopBarProps) {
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

      {onAddOrder && (
        <Pressable
          onPress={onAddOrder}
          accessibilityLabel="Yeni Sipariş"
          className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6"
          style={{
            minHeight: TOUCH.buttonMin,
            maxHeight: TOUCH.buttonMax,
            // Tasarımın kendi düğme dili, `CustomersTopBar`in "+ Yeni
            // Müşteri"siyle birebir aynı (contract §7b: "aynı ölçüler").
            shadowColor: '#0B5D56',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: 2,
          }}
        >
          <MaterialIcons name="add" size={20} className="text-white" />
          <AppText variant="body" className="font-sans-bold text-[17px] text-white">
            Yeni Sipariş
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
