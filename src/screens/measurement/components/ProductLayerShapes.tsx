import { Circle, Group, Line, Path, Rect, Skia } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import { fonOutline, type LayerPlacement, rustikCenters } from '../../../drawing/productLayerGeometry';
import { OUTLINE_STROKE } from './WindowOutline';

/** Dikey tarama periyodu ve şerit kalınlığı (tasarım satır 134: 5px/5px). */
const PANEL_STRIPE_PERIOD = 10;
const PANEL_STRIPE_WIDTH = 5;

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
export function ProductLayerShapes({ placements }: ProductLayerShapesProps) {
  return (
    <Group>
      {placements.map((placement) =>
        placement.type === 'rustik' ? null : placement.shape === 'box' ? (
          <BoxShape key={placement.id} placement={placement} />
        ) : (
          <PanelShape key={placement.id} placement={placement} />
        )
      )}
      {/* Rüstik noktaları fonun ÜSTÜNE, tam opak (§3i-E3/1-2: mekanikler → fon →
          rüstik → çipler); pencere gövdesinin üst iki köşesinde (B-d). */}
      {placements
        .filter((placement) => placement.type === 'rustik')
        .map((placement) => (
          <Group key={`${placement.id}-rustik`}>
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
  return (
    <Group opacity={CURTAIN_OPACITY}>
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={SKIA_COLORS.plainFill}
      />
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

  const stripes: number[] = [];
  for (let offset = 0; offset < placement.width; offset += PANEL_STRIPE_PERIOD) stripes.push(offset);

  // Dolgu + tarama + kenar tek grup, tek opaklık (§3i-E3/2); rüstik noktaları dışarıda, tam opak.
  return (
    <Group opacity={CURTAIN_OPACITY}>
      <Group clip={path}>
        <Rect x={placement.x} y={placement.y} width={placement.width} height={placement.height} color={SKIA_COLORS.fonBase} />
        {stripes.map((offset) => (
          <Rect
            key={offset}
            x={placement.x + offset}
            y={placement.y}
            width={Math.min(PANEL_STRIPE_WIDTH, placement.width - offset)}
            height={placement.height}
            color={SKIA_COLORS.fonStripe}
          />
        ))}
      </Group>
      {/* Panelin kenarı — tasarımda fon panelinin gövdeye bakan yanında `1px #C6D0D1` çizgi var. */}
      <Path path={path} color={SKIA_COLORS.panelEdge} style="stroke" strokeWidth={EDGE_STROKE} />
    </Group>
  );
}

/** Ortadaki kutu — stor düz zeminli, plise 45° taralı, jaluzi stor kutusu + yatay çizgiler. */
function BoxShape({ placement }: { placement: LayerPlacement }) {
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
    <Group>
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
      />
    </Group>
  );
}
