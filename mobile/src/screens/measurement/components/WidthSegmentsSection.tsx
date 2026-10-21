import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement, segmentLabel, totalWidth } from '../../../domain/measurement';
import type { SegmentKind, Window } from '../../../domain/types';
import { useReadOnly } from '../readOnlyContext';
import { missingWidthCount, missingWidthText } from './panelSections';
import { PanelSectionHeader } from './PanelSectionHeader';
import { WidthSegmentRow } from './WidthSegmentRow';

const ADD_BUTTONS: readonly { kind: SegmentKind; label: string }[] = [
  { kind: 'wall', label: '+ Duvar' },
  { kind: 'glass', label: '+ Cam' },
];

interface WidthSegmentsSectionProps {
  win: Window;
  /** Parça listesi açık mı (§3c-2); başlık, ekleme düğmeleri ve Toplam her zaman görünür. */
  open: boolean;
  onToggleOpen: () => void;
  onAddSegment: (kind: SegmentKind) => void;
  onToggleSegmentKind: (segmentId: string, kind: SegmentKind) => void;
  onOpenSegmentNote: (segmentId: string) => void;
  onRemoveSegment: (segmentId: string) => void;
  onMoveSegmentUp: (segmentId: string) => void;
  onMoveSegmentDown: (segmentId: string) => void;
}

/**
 * Sağ panelin "Genişlik Parçaları" bölümü (F0-3, G5a, contract §7g):
 * açılıp kapanan başlık (parça sayısı + eksik genişlik özeti, §3c-2), her
 * zaman görünen "+ Duvar" / "+ Cam" (ikisi de sona ekler, §3c) ve "Toplam",
 * sonra açıksa parça satırları. Ekleme düğmeleri listenin ÜSTÜNDE: 23 parça
 * eklenirken panel kaydırılmak zorunda kalmasın. Ölçüler tasarımdan
 * (`Perde Olcu Ekrani.dc.html` satır 368-388).
 *
 * Son parça da silinebilir — parçasız pencere geçerli bir durum, bu yüzden
 * liste boşken bile ekleme düğmeleri ve "Toplam" satırı gösterilmeye devam eder.
 */
export function WidthSegmentsSection({
  win,
  open,
  onToggleOpen,
  onAddSegment,
  onToggleSegmentKind,
  onOpenSegmentNote,
  onRemoveSegment,
  onMoveSegmentUp,
  onMoveSegmentDown,
}: WidthSegmentsSectionProps) {
  const readOnly = useReadOnly();
  const total = totalWidth(win.widthSegments);

  return (
    <View className="gap-1.5">
      <PanelSectionHeader
        title="Genişlik Parçaları"
        count={win.widthSegments.length}
        missingText={missingWidthText(missingWidthCount(win.widthSegments))}
        hint="tuvalden düzenle"
        open={open}
        onToggle={onToggleOpen}
        accessibilityLabels={{ open: 'Parçaları gizle', closed: 'Parçaları göster' }}
      />

      {!readOnly && (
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
      )}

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

      {open &&
        win.widthSegments.map((segment, index) => (
          <WidthSegmentRow
            key={segment.id}
            segment={segment}
            label={segmentLabel(segment)}
            isFirst={index === 0}
            isLast={index === win.widthSegments.length - 1}
            onToggleKind={() => onToggleSegmentKind(segment.id, segment.kind === 'wall' ? 'glass' : 'wall')}
            onOpenNote={() => onOpenSegmentNote(segment.id)}
            onMoveUp={() => onMoveSegmentUp(segment.id)}
            onMoveDown={() => onMoveSegmentDown(segment.id)}
            onRemove={() => onRemoveSegment(segment.id)}
          />
        ))}
    </View>
  );
}
