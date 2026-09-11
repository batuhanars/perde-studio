import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement, segmentDisplayWeights, segmentLabel } from '../../../domain/measurement';
import type { ProductPosition, WidthSegment } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

/** Şema şeridinin yüksekliği (tasarım satır 570: `height:132px`). */
const STRIP_HEIGHT = 132;

interface PositionSchemeProps {
  segments: readonly WidthSegment[];
  selected: ProductPosition;
  onSelect: (position: ProductPosition) => void;
}

/** İki seçenek aynı konumu mu gösteriyor? */
function isSame(a: ProductPosition, b: ProductPosition): boolean {
  if (a.kind === 'fullWidth') return b.kind === 'fullWidth';
  return b.kind === 'segment' && a.segmentId === b.segmentId;
}

/**
 * Ürün konumu seçici (F0-9, contract §7i) — **tek model.**
 *
 * Şema seçili pencerenin **gerçek parçalarından** üretilir: bölge sayısı
 * `segments.length`, bölge genişlikleri tuvaldekiyle aynı oran
 * (`segmentDisplayWeights` — ikinci bir oran hesabı yazılmadı, çizim ile şema
 * ayrışamasın diye), etiket gerçek veri (`Parça 2 · 180`, ölçü yoksa `?`).
 *
 * Tasarımın jenerik `Sol kanat / Orta / Sağ kanat` şeridi ve ona paralel duran
 * sabit üç elemanlı `posParts` listesi **alınmadı** — F0-9 bu çift modeli
 * kapatıyor: *"Jenerik 'sol kanat / sağ kanat' isimleri kullanılmaz."*
 *
 * Parçasız pencerede (`blank` şablonu) yalnız "Tam genişlik" kalır; şerit
 * çizilmez, çünkü bölünecek bir şey yok.
 */
export function PositionScheme({ segments, selected, onSelect }: PositionSchemeProps) {
  const weights = segmentDisplayWeights(segments);
  const fullWidth: ProductPosition = { kind: 'fullWidth' };

  return (
    <View className="gap-2.5">
      {segments.length > 0 && (
        <View
          className="flex-row gap-[3px] rounded-sm border-2 border-text bg-row-bg p-[3px]"
          style={{ height: STRIP_HEIGHT }}
        >
          {segments.map((segment, index) => {
            const position: ProductPosition = { kind: 'segment', segmentId: segment.id };
            const on = isSame(selected, position);
            return (
              <Pressable
                key={segment.id}
                onPress={() => onSelect(position)}
                style={{ flex: weights[index] }}
                className={
                  on
                    ? 'items-center justify-center rounded bg-primary px-1'
                    : 'items-center justify-center rounded border border-dashed border-line-strong bg-surface-alt px-1'
                }
              >
                <AppText
                  variant="body"
                  className={
                    on
                      ? 'text-center font-sans-bold text-[13px] text-white'
                      : 'text-center font-sans-bold text-[13px] text-text-muted'
                  }
                  numberOfLines={2}
                >
                  {segmentLabel(segment, index)}
                </AppText>
                <AppText
                  variant="measurement"
                  className={
                    on ? 'font-num-semibold text-[17px] text-white' : 'font-num-semibold text-[17px] text-text-muted'
                  }
                >
                  {formatMeasurement(segment.width)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}

      <Pressable
        onPress={() => onSelect(fullWidth)}
        style={{ minHeight: TOUCH.rowMin }}
        className={
          selected.kind === 'fullWidth'
            ? 'items-center justify-center rounded-[10px] bg-primary px-3'
            : 'items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-3'
        }
      >
        <AppText
          variant="body"
          className={
            selected.kind === 'fullWidth'
              ? 'font-sans-bold text-[15px] text-white'
              : 'font-sans-bold text-[15px] text-text-secondary'
          }
        >
          Tam genişlik
        </AppText>
      </Pressable>
    </View>
  );
}
