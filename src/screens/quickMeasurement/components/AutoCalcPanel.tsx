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
 */
export function AutoCalcPanel({ paneCount, totalWidth }: AutoCalcPanelProps) {
  return (
    <View className="gap-3 border-l border-line bg-white p-[18px]">
      <AppText variant="label" className="font-sans-bold">
        Otomatik Hesap
      </AppText>

      <View className="gap-3 rounded-xl border border-line-softer bg-surface p-3">
        <AppText variant="body" className="font-sans-bold text-[15px] text-text-muted">
          Göz adedi
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[25px] text-text">
          {`${paneCount} adet`}
        </AppText>
      </View>

      <View className="gap-3 rounded-xl border border-line-softer bg-surface p-3">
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
