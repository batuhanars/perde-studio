import { Circle, Group, Line, Rect } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { LayerPlacement } from './productLayerGeometry';

/** Dikey tarama periyodu ve şerit kalınlığı (tasarım satır 134: 5px/5px). */
const PANEL_STRIPE_PERIOD = 10;
const PANEL_STRIPE_WIDTH = 5;

/** 45° tarama periyodu ve şerit kalınlığı (tasarım satır 205: 7px/7px). */
const DIAGONAL_STRIPE_PERIOD = 14;
const DIAGONAL_STRIPE_WIDTH = 7;

/** Hat kalınlıkları (tasarım: kutu kenarı 2px, panel yan kenarı 1px). */
const BOX_STROKE = 2;
const EDGE_STROKE = 1;

/** Korniş ayak noktası yarıçapı ve sayısı — F0-8 "ayak noktaları". */
const RAIL_FOOT_RADIUS = 3;
const RAIL_FOOT_COUNT = 3;
const RAIL_STROKE = 2;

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
      {placements.map((placement) => {
        if (placement.shape === 'rail') return <RailShape key={placement.id} placement={placement} />;
        if (placement.shape === 'box') return <BoxShape key={placement.id} placement={placement} />;
        return <PanelShape key={placement.id} placement={placement} />;
      })}
    </Group>
  );
}

/**
 * Dikey panel — fon taralı, tül ve toplama dokusuz (contract §7i: bu ikisinin
 * çizim karşılığı hiçbir kaynakta yok, uydurulmadı).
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

/** Ortadaki kutu — stor düz zeminli, plise 45° taralı. */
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

/**
 * Korniş — F0-8: "üst çizgi + ayak noktaları"; görüşme §4: "üst çizgi
 * üzerindeki noktalar korniş ayakları".
 *
 * Çizgi gövdenin ÜST kenarının hemen altına çiziliyor (fiziksel olarak korniş
 * pencerenin üstünde durur, ama tuvalde üst kenarın üzerinde yer yok — orayı
 * genişlik parçalarının ⊓ işaretleri kullanıyor). Bu yerleşim DEV kararı;
 * contract bir koordinat vermiyor.
 */
function RailShape({ placement }: { placement: LayerPlacement }) {
  const feet: number[] = [];
  for (let index = 0; index < RAIL_FOOT_COUNT; index += 1) {
    // Ayaklar çizgi boyunca eşit aralıkla; uçlara yapışmasın diye
    // yarım aralık içeriden başlıyor.
    feet.push(placement.x + (placement.width * (index + 0.5)) / RAIL_FOOT_COUNT);
  }

  return (
    <Group>
      <Line
        p1={{ x: placement.x, y: placement.y }}
        p2={{ x: placement.x + placement.width, y: placement.y }}
        color={SKIA_COLORS.frame}
        strokeWidth={RAIL_STROKE}
      />
      {feet.map((cx) => (
        <Circle key={cx} cx={cx} cy={placement.y} r={RAIL_FOOT_RADIUS} color={SKIA_COLORS.frame} />
      ))}
    </Group>
  );
}
