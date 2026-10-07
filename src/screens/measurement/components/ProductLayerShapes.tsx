import { Circle, Group, Line, Rect } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { LayerPlacement } from './productLayerGeometry';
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
 * Çizim sırası listedeki sıradır: sonra eklenen katman üste gelir. Faz 0'da
 * z-sıra kontrolü yok (isterlerde de yok) — usta tül'ü fon'dan önce ekliyor,
 * doğal sıra zaten bu.
 */
export function ProductLayerShapes({ placements }: ProductLayerShapesProps) {
  return (
    <Group>
      {placements.map((placement) =>
        placement.shape === 'box' ? (
          <BoxShape key={placement.id} placement={placement} />
        ) : (
          <PanelShape key={placement.id} placement={placement} />
        )
      )}
      {/* Rüstik noktaları fon panellerinin ÜSTÜNE (§3g çizim sırası: fon →
          mekanikler → rüstik → çipler), mekanik kutuların da üstünde. */}
      {placements
        .filter((placement) => placement.type === 'fon' && placement.hasRustik)
        .map((placement) => (
          <Group key={`${placement.id}-rustik`}>
            <Circle cx={placement.x} cy={placement.y} r={RUSTIK_RADIUS} color={SKIA_COLORS.frame} />
            <Circle cx={placement.x + placement.width} cy={placement.y} r={RUSTIK_RADIUS} color={SKIA_COLORS.frame} />
          </Group>
        ))}
    </Group>
  );
}

/**
 * Dikey panel — fon taralı, tül dokusuz (contract §7i: tülün çizim
 * karşılığı hiçbir kaynakta yok, uydurulmadı).
 */
function PanelShape({ placement }: { placement: LayerPlacement }) {
  const striped = placement.type === 'fon';
  const stripes: number[] = [];

  if (striped) {
    for (let offset = 0; offset < placement.width; offset += PANEL_STRIPE_PERIOD) {
      stripes.push(offset);
    }
  }

  return (
    <Group>
      <Rect
        x={placement.x}
        y={placement.y}
        width={placement.width}
        height={placement.height}
        color={striped ? SKIA_COLORS.fonBase : SKIA_COLORS.plainFill}
      />
      {stripes.map((offset) => (
        <Rect
          key={offset}
          x={placement.x + offset}
          // Son şerit panelin dışına taşmasın diye genişliği kırpılıyor —
          // clip'e gerek bırakmayan tek düzeltme.
          y={placement.y}
          width={Math.min(PANEL_STRIPE_WIDTH, placement.width - offset)}
          height={placement.height}
          color={SKIA_COLORS.fonStripe}
        />
      ))}
      {/* Panelin iç kenarı — tasarımda fon panelinin gövdeye bakan yanında
          `1px #C6D0D1` çizgi var. İki yanına da çizilerek panel her konumda
          sınırlı görünüyor. */}
      <Line
        p1={{ x: placement.x, y: placement.y }}
        p2={{ x: placement.x, y: placement.y + placement.height }}
        color={SKIA_COLORS.panelEdge}
        strokeWidth={EDGE_STROKE}
      />
      <Line
        p1={{ x: placement.x + placement.width, y: placement.y }}
        p2={{ x: placement.x + placement.width, y: placement.y + placement.height }}
        color={SKIA_COLORS.panelEdge}
        strokeWidth={EDGE_STROKE}
      />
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
