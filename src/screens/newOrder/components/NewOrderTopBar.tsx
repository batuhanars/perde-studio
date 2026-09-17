import { View } from 'react-native';

import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { formatOrderNumber } from '../../../domain/order';

/** Şerit yüksekliği (contract §10e: "yükseklik 76" — mod ekranı ve Hızlı Ölçü aynı ölçü). */
const TOP_BAR_HEIGHT = 76;

interface NewOrderTopBarProps {
  onBack: () => void;
  customerName: string;
  /** `nextOrderNumber(orders)`in ÖNİZLEMESİ — sipariş henüz oluşmadı (contract §10e). */
  previewOrderNumber: number;
}

/**
 * Mod seçimi ekranının üst şeridi (Sipariş Akışı Tur 2c, contract §10e).
 * Rail yok — geri düğmesi + başlık "Yeni Sipariş" + alt satır "<müşteri adı> ·
 * Sipariş #N". `N` henüz oluşmamış siparişin numarasıdır: kart seçilip
 * `createOrder` çağrılınca üretilen gerçek numarayla birebir aynı çıkar
 * (`nextOrderNumber`in "mevcut en büyük + 1" kuralı hesaplama anları arasında
 * değişmez — aradan başka bir sipariş oluşmadığı sürece).
 */
export function NewOrderTopBar({ onBack, customerName, previewOrderNumber }: NewOrderTopBarProps) {
  return (
    <View
      className="flex-row items-center gap-3.5 border-b border-line bg-white px-6"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <BackButton onPress={onBack} />

      <View className="flex-1 justify-center gap-px">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          Yeni Sipariş
        </AppText>
        <AppText variant="body" className="font-sans-semibold text-[13.5px] text-text-muted" numberOfLines={1}>
          {`${customerName} · Sipariş ${formatOrderNumber(previewOrderNumber)}`}
        </AppText>
      </View>
    </View>
  );
}
