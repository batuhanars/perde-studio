import { View } from 'react-native';

import { BackButton } from '../../../components/shared/BackButton';
import { MissingPill } from '../../../components/shared/MissingPill';
import { AppText } from '../../../components/ui/AppText';
import { formatOrderNumber } from '../../../domain/order';

/**
 * Şerit yüksekliği (contract §10f: "mod ekranıyla aynı ölçüler"). Dışa
 * aktarılıyor (Tur 2d-d, contract §10l/5) — seri girişin sabit tuş takımı
 * konumu ("üstü üst barın hemen altında, 76+16") bu sabitin AYNISINI
 * kullanıyor, ikinci bir `76` kopyası yazılmaz.
 */
export const QUICK_MEASUREMENT_TOP_BAR_HEIGHT = 76;

interface QuickMeasurementTopBarProps {
  /** iPad'de TEK çıkış yolu (§5b) — `router.back()` müşteri detayına döner (contract §10d/2). */
  onBack: () => void;
  customerName: string;
  orderNumber: number;
  /** `quickMissingCount`ten hazır metin (ör. "3 ölçü eksik") — 0 iken `null`, hap hiç çizilmez. */
  missingText: string | null;
}

/**
 * Hızlı Ölçü ekranının üst şeridi (Sipariş Akışı Tur 2d, contract §10f).
 * Mod seçimi ekranıyla aynı ölçüler, rail yok. Sağda "N ölçü eksik" hapı —
 * detaylı ekranın `TopBar`ındaki hapla AYNI bileşen (`MissingPill`, Tur 2b
 * promosyonu). "Siparişi Tamamla" için yer boş (contract §10a).
 */
export function QuickMeasurementTopBar({ onBack, customerName, orderNumber, missingText }: QuickMeasurementTopBarProps) {
  return (
    <View
      className="flex-row items-center gap-3.5 border-b border-line bg-white px-6"
      style={{ height: QUICK_MEASUREMENT_TOP_BAR_HEIGHT }}
    >
      <BackButton onPress={onBack} />

      <View className="flex-1 justify-center gap-px">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          Hızlı Ölçü
        </AppText>
        <AppText variant="body" className="font-sans-semibold text-[13.5px] text-text-muted" numberOfLines={1}>
          {`${customerName} · Sipariş ${formatOrderNumber(orderNumber)}`}
        </AppText>
      </View>

      {missingText !== null && <MissingPill text={missingText} />}
    </View>
  );
}
