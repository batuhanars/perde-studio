import { Circle, Group, Line, Paint } from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import { LIGHT_MARK_HEX } from '@shared/drawing/layerColors';
import { chainStrokes, layerDetailOps } from '@shared/drawing/layerDetails';
import { layerSurfaceOps } from '@shared/drawing/layerSurface';
import {
  chainShape,
  EDGE_STROKE_DP,
  EXCLUDED_OPACITY,
  layerDrawList,
  RUSTIK_KNOB_INNER_RATIO,
  RUSTIK_KNOB_RADIUS_DP,
  RUSTIK_ROD_WIDTH_DP,
} from '@shared/drawing/patternGeometry';
import { type BodyRect, type LayerPlacement, rustikCenters, rustikLine } from '@shared/drawing/productLayerGeometry';
import { DetailOps } from './DetailOps';

/** Hat kalınlıkları ve desen sabitleri `drawing/patternGeometry.ts`te (PDF çizimiyle ortak). */
const EDGE_STROKE = EDGE_STROKE_DP;

/** Rustik uç başlığının yarıçapı (Teslim AZ, `RUSTIK_RADIUS_DP` × 1,5). */
const RUSTIK_RADIUS = RUSTIK_KNOB_RADIUS_DP;

interface ProductLayerShapesProps {
  placements: readonly LayerPlacement[];
  /** Gövde: zincirin altını geçmemesi (C-d) ve katman detaylarının sınırı (Teslim Revize M1). */
  body: BodyRect;
}

/**
 * Ürün katmanlarının Skia geometrisi (F0-8 — contract §7i).
 *
 * **Yalnız şekil çizer** (contract §1 kilitli karar); zemin ve detay tarifi `@shared/drawing`dan gelir. Katman etiketleri
 * (`STOR`, `FON` …) Skia `Text` ile değil, `<Canvas>`'ın üstündeki RN
 * katmanında yazılır — `ProductLayerLabels`.
 *
 * Çizim sırası `productLayerPlacements`in verdiği sıradır (§3i-E3/1): tül →
 * mekanikler → fon; rustik noktaları bunların üstünde.
 */
export function ProductLayerShapes({ placements, body }: ProductLayerShapesProps) {
  // Sıra `layerDrawList`te (C4-e): güneşlik → tül → mekanik kutular → fon → zincirler → rustik.
  return (
    <Group>
      {layerDrawList(placements, body).map((item) => {
        const { placement } = item;
        if (item.kind === 'chain') return <ChainView key={`${placement.id}-chain`} placement={placement} body={body} />;
        if (item.kind === 'rustik') {
          return (
            <Group key={`${placement.id}-rustik`} opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
              {(() => {
                const line = rustikLine(placement, RUSTIK_RADIUS);
                return line === null ? null : (
                  <Line p1={line.p1} p2={line.p2} color={SKIA_COLORS.rustik} style="stroke" strokeWidth={RUSTIK_ROD_WIDTH_DP} strokeCap="round" />
                );
              })()}
              {rustikCenters(placement, RUSTIK_RADIUS).map((center, index) => (
                <Group key={index}>
                  <Circle cx={center.x} cy={center.y} r={RUSTIK_RADIUS} color={SKIA_COLORS.rustik} />
                  <Circle cx={center.x} cy={center.y} r={RUSTIK_RADIUS * RUSTIK_KNOB_INNER_RATIO} color={SKIA_COLORS.rustikInner} />
                </Group>
              ))}
            </Group>
          );
        }
        if (placement.type !== 'fon') return <SurfaceShape key={placement.id} placement={placement} body={body} />;
        // Orta ve kaydırılmış fon gövdeyi aşabilir (M6/4): aşan kısım kırpılır.
        return (
          <Group key={placement.id} clip={{ x: body.left, y: body.top, width: body.right - body.left, height: body.bottom - body.top }}>
            <SurfaceShape placement={placement} body={body} />
          </Group>
        );
      })}
    </Group>
  );
}

/** Zincir: kutudan ayrı geçişte çizilir (C4-e); dahil olmayanınki soluk. */
function ChainView({ placement, body }: { placement: LayerPlacement; body: Pick<BodyRect, 'bottom'> }) {
  const chain = chainShape(placement, body);
  if (chain === null) return null;
  const { lines, dots } = chainStrokes(placement, chain);
  const color = (light: boolean) => (light ? LIGHT_MARK_HEX : SKIA_COLORS.frame);
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      {lines.map((line, index) => (
        <Line key={index} p1={{ x: line.x, y: line.y1 }} p2={{ x: line.x, y: line.y2 }} color={color(line.light)} strokeWidth={EDGE_STROKE} />
      ))}
      {dots.map((dot) => (
        <Circle key={dot.x} cx={dot.x} cy={dot.y} r={chain.radius} color={color(dot.light)} />
      ))}
    </Group>
  );
}

/** Grup saydamlığı (SVG `<g opacity>` ile aynı anlam): 1'in altında ayrı katmanda birleştirilir. */
function OpacityGroup({ opacity, children }: { opacity: number; children: React.ReactNode }) {
  return opacity === 1 ? <Group>{children}</Group> : <Group layer={<Paint opacity={opacity} />}>{children}</Group>;
}

/**
 * Zemin + detay (`layerSurfaceOps` / `layerDetailOps`): şekil bilgisi burada YOK. Listeler içerik anahtarıyla
 * saklanır; tuval yakınlaştırılıp kaydırıldığında yeniden üretilmez.
 */
function SurfaceShape({ placement, body }: { placement: LayerPlacement; body: BodyRect }) {
  const key = JSON.stringify([placement, body]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` placement ve body içeriğinin kendisidir
  const { surface, details } = useMemo(() => ({ surface: layerSurfaceOps(placement), details: layerDetailOps(placement, body) }), [key]);
  return (
    <OpacityGroup opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <OpacityGroup opacity={surface.opacity}>
        <DetailOps ops={surface.fill} />
      </OpacityGroup>
      <DetailOps ops={surface.lines} />
      <DetailOps ops={details} />
      <DetailOps ops={surface.border} />
    </OpacityGroup>
  );
}
