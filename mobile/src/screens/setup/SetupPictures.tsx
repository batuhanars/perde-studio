import { View } from 'react-native';

import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../components/ui/AppText';
import { EXAMPLE_WIDTH_CM } from '@shared/domain/setupExample';

/** Kıvrım sayısı sınırlı: büyük katsayı ekranı yormaz. */
const FOLDS_PER_RATIO = 4;
const MIN_FOLDS = 4;
const MAX_FOLDS = 24;
/** Çubuklarda en kısa ölçek: bu katsayıya kadar çubuk boyu sabit ölçekte büyür. */
const MIN_SCALE_RATIO = 3;

/** Pencerenin önünde, katsayı arttıkça kıvrımı sıklaşan tül. `ratio` yoksa soluk. `fill`: kalan yüksekliği doldurur. */
export function CurtainPicture({ ratio, fill = false }: { ratio: number | null; fill?: boolean }) {
  const folds = Math.min(MAX_FOLDS, Math.max(MIN_FOLDS, Math.round((ratio ?? 1) * FOLDS_PER_RATIO)));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tül önizlemesi" className={fill ? 'flex-1 px-4' : 'px-4'}>
      <View className="h-2.5 rounded-full bg-primary-border" />
      <View className={fill ? 'mx-3 flex-1' : 'mx-3 h-24'}>
        <View className="absolute inset-x-4 bottom-2 top-1.5 bg-glass">
          <View className="absolute inset-y-0 left-1/2 -ml-[3px] w-1.5 bg-white" />
          <View className="absolute inset-x-0 top-[38%] h-1.5 bg-white" />
        </View>
        <View className={`flex-1 flex-row ${ratio === null ? 'opacity-30' : 'opacity-85'}`}>
          {Array.from({ length: folds * 2 }, (_, index) => (
            <View key={index} className="flex-1 bg-tul-bg">
              {index % 2 === 1 && <View className="flex-1 bg-tul-fg opacity-20" />}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

interface BarProps {
  label: string;
  text: string;
  parts: { flex: number; tone: string }[];
  /** Lacivert zemin: yazı beyaz, boş iz çizilmez. */
  onDark: boolean;
}

function Bar({ label, text, parts, onDark }: BarProps) {
  const used = parts.reduce((sum, part) => sum + part.flex, 0);
  return (
    <View className="flex-row items-center gap-2">
      <AppText variant="subtitle" className={onDark ? 'w-16 text-white' : 'w-16'}>
        {label}
      </AppText>
      <View className={`h-3 flex-1 flex-row overflow-hidden rounded-full ${onDark ? '' : 'bg-surface-alt'}`}>
        {parts.map((part, index) => (
          <View key={index} className={part.tone} style={{ flex: part.flex }} />
        ))}
        <View style={{ flex: Math.max(0, 1 - used) }} />
      </View>
      <AppText className={`w-20 text-right font-num-semibold text-[14px] ${onDark ? (text === '?' ? 'text-eksik-border' : 'text-white') : ''}`}>{text}</AppText>
    </View>
  );
}

/** Pencere ve kumaş genişliği yan yana; pay ayrı renkte. Katsayı yoksa `?`. */
export function FabricBars({ ratio, allowanceCm, onDark = false }: { ratio: number | null; allowanceCm: number | null; onDark?: boolean }) {
  const window = EXAMPLE_WIDTH_CM;
  const pay = Math.max(allowanceCm ?? 0, 0);
  const cloth = ratio === null ? null : window * ratio;
  const scale = window * Math.max(ratio ?? 1, MIN_SCALE_RATIO) + pay;
  return (
    <View className="gap-2 px-4">
      <Bar onDark={onDark} label="Pencere" text={`${window} cm`} parts={[{ flex: window / scale, tone: onDark ? 'bg-primary-border' : 'bg-primary' }]} />
      <Bar
        onDark={onDark}
        label="Kumaş"
        text={cloth === null ? '?' : `${formatMeasurement(cloth + pay)} cm`}
        parts={
          cloth === null
            ? []
            : [
                { flex: cloth / scale, tone: onDark ? 'bg-primary-border' : 'bg-tul-fg' },
                { flex: pay / scale, tone: 'bg-eksik-border' },
              ]
        }
      />
    </View>
  );
}
