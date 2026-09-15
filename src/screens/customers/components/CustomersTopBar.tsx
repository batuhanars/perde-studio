import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

/** Şerit yüksekliği (contract §7a: "Yükseklik 76"). */
const TOP_BAR_HEIGHT = 76;

interface CustomersTopBarProps {
  onAddCustomer: () => void;
}

/**
 * Üst şerit (contract §7a). Solda başlık, sağda "+ Yeni Müşteri".
 *
 * **Çevrimdışı rozeti ÇİZİLMEZ** (contract: "senkron Faz 2") — bu ekranda
 * hiç yer tutmuyor, `MissingSummary` gibi koşullu bir slot bile yok, çünkü
 * hiçbir zaman gösterilecek bir hâli yok.
 */
export function CustomersTopBar({ onAddCustomer }: CustomersTopBarProps) {
  return (
    <View
      className="flex-row items-center justify-between border-b border-line bg-white px-6"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <AppText variant="body" className="font-sans-bold text-[26px] text-text" style={{ letterSpacing: -0.26 }}>
        Müşteriler
      </AppText>

      <Pressable
        onPress={onAddCustomer}
        accessibilityLabel="Yeni Müşteri"
        className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6"
        style={{
          minHeight: TOUCH.buttonMin,
          maxHeight: TOUCH.buttonMax,
          // Tasarımın kendi düğme dili: altında 2px primary-dark gölge
          // (contract §7a). RN inline `style`de — NativeWind `className`
          // shadow* token okuyamıyor (bkz. `RoomMenu`/`PanelHandle`in aynı
          // gerekçesi).
          shadowColor: '#0B5D56',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 1,
          shadowRadius: 0,
          elevation: 2,
        }}
      >
        <MaterialIcons name="add" size={20} className="text-white" />
        <AppText variant="body" className="font-sans-bold text-[17px] text-white">
          Yeni Müşteri
        </AppText>
      </Pressable>
    </View>
  );
}
