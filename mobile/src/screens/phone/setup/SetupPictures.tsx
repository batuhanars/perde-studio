import { View } from 'react-native';

import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { EXAMPLE_WIDTH_CM } from '../../setup/setupExample';

/** Kıvrım sayısı sınırlı: büyük katsayı ekranı yormaz. */
const FOLDS_PER_RATIO = 4;
const MIN_FOLDS = 4;
const MAX_FOLDS = 24;
/** Çubuklarda en kısa ölçek: bu katsayıya kadar çubuk boyu sabit ölçekte büyür. */
const MIN_SCALE_RATIO = 3;

/** Katsayı arttıkça kıvrımı sıklaşan tül. `ratio` yoksa düz. */
export function CurtainPicture({ ratio }: { ratio: number | null }) {
  const folds = Math.min(MAX_FOLDS, Math.max(MIN_FOLDS, Math.round((ratio ?? 1) * FOLDS_PER_RATIO)));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tül önizlemesi" className="px-4">
      <View className="h-2.5 rounded-full bg-primary-border" />
      <View className="mx-3 h-24 flex-row overflow-hidden bg-primary-border">
        {Array.from({ length: folds * 2 }, (_, index) => (
          <View key={index} className={`flex-1 ${index % 2 === 0 ? 'bg-tul-bg' : 'bg-tul-fg opacity-30'}`} />
        ))}
      </View>
    </View>
  );
}

function Bar({ label, text, parts }: { label: string; text: string; parts: { flex: number; tone: string }[] }) {
  const used = parts.reduce((sum, part) => sum + part.flex, 0);
  return (
    <View className="flex-row items-center gap-2">
      <AppText variant="subtitle" className="w-16">
        {label}
      </AppText>
      <View className="h-3 flex-1 flex-row overflow-hidden rounded-full bg-surface-alt">
        {parts.map((part, index) => (
          <View key={index} className={part.tone} style={{ flex: part.flex }} />
        ))}
        <View style={{ flex: Math.max(0, 1 - used) }} />
      </View>
      <AppText className="w-20 text-right font-num-semibold text-[14px]">{text}</AppText>
    </View>
  );
}

/** Pencere ve kumaş genişliği yan yana; pay ayrı renkte. Katsayı yoksa `?`. */
export function FabricBars({ ratio, allowanceCm }: { ratio: number | null; allowanceCm: number | null }) {
  const window = EXAMPLE_WIDTH_CM;
  const pay = Math.max(allowanceCm ?? 0, 0);
  const cloth = ratio === null ? null : window * ratio;
  const scale = window * Math.max(ratio ?? 1, MIN_SCALE_RATIO) + pay;
  return (
    <View className="gap-2 px-4">
      <Bar label="Pencere" text={`${window} cm`} parts={[{ flex: window / scale, tone: 'bg-primary' }]} />
      <Bar
        label="Kumaş"
        text={cloth === null ? '?' : `${formatMeasurement(cloth + pay)} cm`}
        parts={
          cloth === null
            ? []
            : [
                { flex: cloth / scale, tone: 'bg-tul-fg' },
                { flex: pay / scale, tone: 'bg-eksik-border' },
              ]
        }
      />
    </View>
  );
}
