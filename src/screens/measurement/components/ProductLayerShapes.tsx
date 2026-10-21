import { Circle, DashPathEffect, Group, Line, Path, Rect, Skia } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import {
  chainShape,
  EXCLUDED_DASH_DP,
  EXCLUDED_GAP_DP,
  EXCLUDED_OPACITY,
  fonFoldLines,
  panelLineSpacing,
  verticalPatternLines,
} from '../../../drawing/patternGeometry';
import { fonOutline, type BodyRect, type LayerPlacement, rustikCenters } from '../../../drawing/productLayerGeometry';
import { OUTLINE_STROKE } from './WindowOutline';

/** 45° tarama periyodu ve şerit kalınlığı (tasarım satır 205: 7px/7px). */
const DIAGONAL_STRIPE_PERIOD = 14;
const DIAGONAL_STRIPE_WIDTH = 7;

/** Hat kalınlıkları (tasarım: kutu kenarı 2px, panel yan kenarı 1px). */
const BOX_STROKE = 2;
const EDGE_STROKE = 1;

/** Rüstik noktasının yarıçapı = çerçeve hattı kalınlığı × 3 (Ölçü Modeli v2 §3g). */
const RUSTIK_RADIUS = OUTLINE_STROKE * 3;

/**
 * Tül ve fonun opaklığı (§3g-2/4, §3i-E3/2): tek sabit, iki katman. Duvar
 * dolgusu tülün, mekanik kutu fonun altından seçilsin.
 */
const CURTAIN_OPACITY = 0.5;

/** Jaluzi çizgilerinin aralığı: kutu yüksekliğinin %10'u (§3g — kâğıtta jaluzi böyle çiziliyor). */
const JALUZI_LINE_SPACING_RATIO = 0.1;

interface ProductLayerShapesProps {
  placements: readonly LayerPlacement[];
  /** Zincirin gövde altını geçmemesi için gövdenin alt kenarı (C-d). */
  body: Pick<BodyRect, 'bottom'>;
}

/** Dahil olmayan katmanın kesik/boşluk deseni (C-e); dahil olanda çizim hiç değişmez. */
function excludedDash(included: boolean) {
  return included ? null : <DashPathEffect intervals={[EXCLUDED_DASH_DP, EXCLUDED_GAP_DP]} />;
}

/**
 * Ürün katmanlarının Skia geometrisi (F0-8 — contract §7i).
 *
 * **Yalnız şekil çizer** (contract §1 kilitli karar). Katman etiketleri
 * (`STOR`, `FON` …) Skia `Text` ile değil, `<Canvas>`'ın üstündeki RN
 * katmanında yazılır — `ProductLayerLabels`.
 *
 * Tarama desenleri (`repeating-linear-gradient`) Skia'da yok; dikey tarama
 * şerit `Rect`leriyle, 45° tarama bir `Group clip` içine dizilmiş çapraz
 * `Line`larla çiziliyor. Dikey şeritler kutunun içine kırpılarak üretildiği
 * için orada clip'e gerek yok.
 *
 * Çizim sırası `productLayerPlacements`in verdiği sıradır (§3i-E3/1): tül →
 * mekanikler → fon; rüstik noktaları bunların üstünde.
 */
export function ProductLayerShapes({ placements, body }: ProductLayerShapesProps) {
  return (
    <Group>
      {placements.map((placement) =>
        placement.type === 'rustik' ? null : placement.shape === 'box' ? (
          <BoxShape key={placement.id} placement={placement} body={body} />
        ) : (
          <PanelShape key={placement.id} placement={placement} />
        )
      )}
      {/* Rüstik noktaları fonun ÜSTÜNE, tam opak (§3i-E3/1-2: mekanikler → fon →
          rüstik → çipler); pencere gövdesinin üst iki köşesinde (B-d). */}
      {placements
        .filter((placement) => placement.type === 'rustik')
        .map((placement) => (
          <Group key={`${placement.id}-rustik`} opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
            {rustikCenters(placement, RUSTIK_RADIUS).map((center, index) => (
              <Circle key={index} cx={center.x} cy={center.y} r={RUSTIK_RADIUS} color={SKIA_COLORS.frame} />
            ))}
          </Group>
        ))}
    </Group>
  );
}

/**
 * Dikey panel: tül dokusuz ve YARI SAYDAM (duvar dolgusu altından görünsün,
 * §3g-2/4); fon taralı ve aşağı doğru incelir (§3g-2/2, `fonOutline`).
 */
function PanelShape({ placement }: { placement: LayerPlacement }) {
  return placement.type === 'fon' ? <FonShape placement={placement} /> : <TulShape placement={placement} />;
}

function TulShape({ placement }: { placement: LayerPlacement }) {
  const spacing = panelLineSpacing(placement.type);
  const lines = spacing === null ? [] : verticalPatternLines(placement, spacing);
  const lineColor = placement.type === 'guneslik' ? SKIA_COLORS.guneslikLine : SKIA_COLORS.tulLine;
  // Dolgu yarı saydam, çizgiler üstünde; dahil olmayanda tüm şekil ek opaklıkla ve kenarı kesikli.
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Group opacity={CURTAIN_OPACITY}>
        <Rect
          x={placement.x}
          y={placement.y}
          width={placement.width}
          height={placement.height}
          color={SKIA_COLORS.plainFill}
        />
        {lines.map((line) => (
          <Line key={line.x} p1={{ x: line.x, y: line.y1 }} p2={{ x: line.x, y: line.y2 }} color={lineColor} strokeWidth={EDGE_STROKE} />
        ))}
        {!placement.included && (
          <Rect
            x={placement.x}
            y={placement.y}
            width={placement.width}
            height={placement.height}
            color={SKIA_COLORS.panelEdge}
            style="stroke"
            strokeWidth={EDGE_STROKE}
          >
            {excludedDash(false)}
          </Rect>
        )}
      </Group>
    </Group>
  );
}

/**
 * Fon: üst kenar tam panel genişliği, dış kenar düz, iç kenar Bézier ile içe
 * (alt genişlik = üst × `FON_BOTTOM_WIDTH_RATIO`). Tarama bu yola KIRPILIR:
 * şeritler panelin dikdörtgeninde üretilir, `Group clip` dışına taşanı keser.
 */
function FonShape({ placement }: { placement: LayerPlacement }) {
  const outline = fonOutline(placement);
  const path = Skia.Path.Make();
  path.moveTo(outline.topOuter.x, outline.topOuter.y);
  path.lineTo(outline.topInner.x, outline.topInner.y);
  path.quadTo(outline.control.x, outline.control.y, outline.bottomInner.x, outline.bottomInner.y);
  path.lineTo(outline.bottomOuter.x, outline.bottomOuter.y);
  path.close();

  const folds = fonFoldLines(placement).map((fold) => {
    const foldPath = Skia.Path.Make();
    foldPath.moveTo(fold.from.x, fold.from.y);
    foldPath.quadTo(fold.control.x, fold.control.y, fold.to.x, fold.to.y);
    return foldPath;
  });

  // Dolgu + tarama + kenar tek grup, tek opaklık (§3i-E3/2); rüstik noktaları dışarıda, tam opak.
  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Group opacity={CURTAIN_OPACITY}>
        <Group clip={path}>
          <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={SKIA_COLORS.fonBase} />
        </Group>
        {/* Kıvrım çizgileri (C-c): dış kenar ile iç Bézier kenar arasında, iç kenara uyumlu eğriler. */}
        {folds.map((foldPath, index) => (
          <Path key={index} path={foldPath} color={SKIA_COLORS.fonStripe} style="stroke" strokeWidth={EDGE_STROKE} />
        ))}
        {/* Panelin kenarı — tasarımda fon panelinin gövdeye bakan yanında `1px #C6D0D1` çizgi var. */}
        <Path path={path} color={SKIA_COLORS.panelEdge} style="stroke" strokeWidth={EDGE_STROKE}>
          {excludedDash(placement.included)}
        </Path>
      </Group>
    </Group>
  );
}

/** Ortadaki kutu — stor düz zeminli, plise 45° taralı, jaluzi stor kutusu + yatay çizgiler. */
function BoxShape({ placement, body }: { placement: LayerPlacement; body: Pick<BodyRect, 'bottom'> }) {
  const chain = chainShape(placement, body);
  const isPlise = placement.type === 'plise';
  const diagonals: number[] = [];

  if (isPlise) {
    // 45° şeritler: sol üstten sağ alta, kutunun köşegen uzunluğu kadar
    // ilerleyerek. Kutunun dışına taşanları `Group clip` kırpıyor.
    const span = placement.width + placement.height;
    for (let offset = -placement.height; offset < span; offset += DIAGONAL_STRIPE_PERIOD) {
      diagonals.push(offset);
    }
  }

  return (
    <Group opacity={placement.included ? 1 : EXCLUDED_OPACITY}>
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={isPlise ? SKIA_COLORS.pliseBase : SKIA_COLORS.storFill}
      />
      {isPlise && (
        <Group clip={{ x: placement.x, y: placement.y, width: placement.width, height: placement.height }}>
          {diagonals.map((offset) => (
            <Line
              key={offset}
              p1={{ x: placement.x + offset, y: placement.y }}
              p2={{ x: placement.x + offset + placement.height, y: placement.y + placement.height }}
              color={SKIA_COLORS.pliseStripe}
              strokeWidth={DIAGONAL_STRIPE_WIDTH}
            />
          ))}
        </Group>
      )}
      {placement.type === 'jaluzi' &&
        Array.from({ length: Math.round(1 / JALUZI_LINE_SPACING_RATIO) - 1 }, (_, index) => {
          const y = placement.y + placement.height * JALUZI_LINE_SPACING_RATIO * (index + 1);
          return (
            <Line
              key={index}
              p1={{ x: placement.x, y }}
              p2={{ x: placement.x + placement.width, y }}
              color={SKIA_COLORS.panelEdge}
              strokeWidth={EDGE_STROKE}
            />
          );
        })}
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={isPlise ? SKIA_COLORS.pliseBorder : SKIA_COLORS.storBorder}
        style="stroke"
        strokeWidth={BOX_STROKE}
      >
        {excludedDash(placement.included)}
      </Rect>
      {chain !== null && (
        <>
          <Line p1={{ x: chain.x, y: chain.y1 }} p2={{ x: chain.x, y: chain.y2 }} color={SKIA_COLORS.frame} strokeWidth={EDGE_STROKE} />
          <Circle cx={chain.dot.x} cy={chain.dot.y} r={chain.radius} color={SKIA_COLORS.frame} />
        </>
      )}
    </Group>
  );
}
