import { Group, Rect } from '@shopify/react-native-skia';

import type { WidthSegment } from '../../../domain/types';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { BodyRect } from '../../../drawing/productLayerGeometry';

interface WallFillsProps {
  segments: readonly WidthSegment[];
  /** `WindowOutline`ın aldığı sınırların aynısı: n parça için n+1 x değeri. */
  segmentBoundaries: readonly number[];
  body: BodyRect;
}

/**
 * Duvar parçalarının dolgusu (Ölçü Modeli v2 §3e) — Skia geometrisi.
 *
 * Cam parçası boş ⊓ olarak kalır; duvar aynı kutunun içinde `wallFill` ile
 * doldurulur, perdeci kâğıtta da duvarı camdan böyle ayırıyor. Aralıklar
 * `WindowOutline`la aynı `segmentBoundaries`ten geldiği için dolgu ile hat
 * ayrışamaz. Gövdenin üst kenarı ⊓ parçalarıyla başladığı için dolgu da
 * gövde üstünden alt kenara kadar tam yüksekliktedir.
 */
export function WallFills({ segments, segmentBoundaries, body }: WallFillsProps) {
  return (
    <Group>
      {segments.map((segment, index) => {
        if (segment.kind !== 'wall') return null;
        const left = segmentBoundaries[index];
        const right = segmentBoundaries[index + 1];
        if (left === undefined || right === undefined || right <= left) return null;
        return (
          <Rect
            key={segment.id}
            x={left}
            y={body.top}
            width={right - left}
            height={body.bottom - body.top}
            color={SKIA_COLORS.wallFill}
          />
        );
      })}
    </Group>
  );
}
