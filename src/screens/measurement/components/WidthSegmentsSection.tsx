import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement, segmentLabel, totalWidth } from '../../../domain/measurement';
import type { SegmentKind, Window } from '../../../domain/types';
import { WidthSegmentRow } from './WidthSegmentRow';

const ADD_BUTTONS: readonly { kind: SegmentKind; label: string }[] = [
  { kind: 'wall', label: '+ Duvar' },
  { kind: 'glass', label: '+ Cam' },
];

interface WidthSegmentsSectionProps {
  win: Window;
  onAddSegment: (kind: SegmentKind) => void;
  onToggleSegmentKind: (segmentId: string, kind: SegmentKind) => void;
  onRemoveSegment: (segmentId: string) => void;
  onMoveSegmentUp: (segmentId: string) => void;
  onMoveSegmentDown: (segmentId: string) => void;
}

/**
 * Sağ panelin "Genişlik Parçaları" bölümü (F0-3, G5a, contract §7g):
 * bölüm etiketi + "tuvalden düzenle" ipucu, parça satırları, "+ Duvar" ve
 * "+ Cam" (ikisi de sona ekler, §3c), "Toplam". Ölçüler tasarımdan (`Perde Olcu Ekrani.dc.html`
 * satır 368-388).
 *
 * Son parça da silinebilir — parçasız pencere geçerli bir durum, bu yüzden
 * liste boşken bile ekleme düğmeleri ve "Toplam" satırı gösterilmeye devam eder.
 */
export function WidthSegmentsSection({
  win,
  onAddSegment,
  onToggleSegmentKind,
  onRemoveSegment,
  onMoveSegmentUp,
  onMoveSegmentDown,
}: WidthSegmentsSectionProps) {
  const total = totalWidth(win.widthSegments);

  return (
    <View className="gap-1.5">
      <View className="flex-row items-baseline justify-between">
        <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-label">
          Genişlik Parçaları
        </AppText>
        <AppText variant="body" className="text-[12px] font-sans-semibold text-hint-muted">
          tuvalden düzenle
        </AppText>
      </View>

      {win.widthSegments.map((segment, index) => (
        <WidthSegmentRow
          key={segment.id}
          segment={segment}
          label={segmentLabel(segment)}
          isFirst={index === 0}
          isLast={index === win.widthSegments.length - 1}
          onToggleKind={() => onToggleSegmentKind(segment.id, segment.kind === 'wall' ? 'glass' : 'wall')}
          onMoveUp={() => onMoveSegmentUp(segment.id)}
          onMoveDown={() => onMoveSegmentDown(segment.id)}
          onRemove={() => onRemoveSegment(segment.id)}
        />
      ))}

      <View className="flex-row gap-2">
        {ADD_BUTTONS.map(({ kind, label }) => (
          <Pressable
            key={kind}
            onPress={() => onAddSegment(kind)}
            className="flex-1 items-center justify-center rounded-[10px] border-[1.5px] border-dashed border-dashed-line bg-white"
            style={{ height: 40 }}
          >
            <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>

      <View
        className="flex-row items-center justify-between rounded-[10px] border border-primary-border bg-primary-light px-3.5"
        style={{ height: 44 }}
      >
        <AppText variant="body" className="font-sans-bold text-[15px] text-primary-dark">
          Toplam
        </AppText>
        <AppText variant="measurement" className="font-num-bold text-[25px] text-primary">
          {formatMeasurement(total)}
        </AppText>
      </View>
    </View>
  );
}
