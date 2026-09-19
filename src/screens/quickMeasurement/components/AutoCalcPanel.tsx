import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement } from '../../../domain/measurement';
import type { Measurement } from '../../../domain/types';

interface AutoCalcPanelProps {
  paneCount: number;
  totalWidth: Measurement;
}

/**
 * "Otomatik Hesap" paneli (Sipariş Akışı Tur 2d, contract §10f): göz adedi +
 * toplam genişlik, ikisi de `quickMeasurement.ts`teki saf fonksiyonlardan
 * (`paneCount`, `totalWidthAcrossGroups`) — bu component hiçbir hesap
 * yapmaz, yalnız gösterir.
 *
 * Genişliği `LAYOUT.autoCalcPanel`den (ayrı bölge, contract: "biri değişince
 * öteki değişmemeli") gelen değer — bu component kendi genişliğini
 * belirlemez, çağıran ekran verir.
 *
 * **Kök nedeniyle düzeltilen iki kusur (Tur 2d-d, contract §10l/2-3, PM
 * cihazda ölçtü):**
 * 1. Panel üst bardan ekranın altına TAM BOY olmalıydı; kök neden bu
 *    component'in kendi kök `View`ine `flex-1` verilmemesiydi — RN Yoga'da
 *    bir `View`, `flex-1` almadıkça dikey `column` bir ebeveynin içinde
 *    KENDİ İÇERİĞİ kadar yer kaplar, ebeveyni (`QuickMeasurementScreen`deki
 *    genişliği sabit `View`) zaten tam boy olsa bile. Sonuç: beyaz zemin
 *    içerik bitince kesiliyor, altında ekranın kendi zemini görünüyordu.
 * 2. Hesap satırlarında etiket ile değer alt alta değil YAN YANA olmalıydı
 *    (tasarımın `calcRow`u: `flex-row`, `space-between`, dikeyde ortalı) —
 *    `gap-3` ile dikey (`column`, RN'in varsayılan yönü) dizilmişti.
 */
export function AutoCalcPanel({ paneCount, totalWidth }: AutoCalcPanelProps) {
  return (
    <View className="flex-1 gap-3 border-l border-line bg-white p-[18px]">
      <AppText variant="label" className="font-sans-bold">
        Otomatik Hesap
      </AppText>

      <View className="flex-row items-center justify-between rounded-xl border border-line-softer bg-surface p-3">
        <AppText variant="body" className="font-sans-bold text-[15px] text-text-muted">
          Göz adedi
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[25px] text-text">
          {`${paneCount} adet`}
        </AppText>
      </View>

      <View className="flex-row items-center justify-between rounded-xl border border-line-softer bg-surface p-3">
        <AppText variant="body" className="font-sans-bold text-[15px] text-text-muted">
          Toplam genişlik
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[25px] text-text">
          {`${formatMeasurement(totalWidth)} cm`}
        </AppText>
      </View>
    </View>
  );
}
