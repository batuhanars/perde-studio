/**
 * Kumaş zeminleri (Teslim Revize BN): tül, güneşlik, fon. Saf. Kıvrım, dış kenardan iç kenara oranla bölünen dar
 * şeritlerin tonudur: düz kumaşta tek yatay gradyan, bağlı kumaşta eğriyi izleyen çokgenler. Eğriler
 * `fonOutline` / `tulGatherOutlines`ten okunur, burada yeni geometri yok.
 */
import { DOC_COLORS } from '../documents/documentColors';
import { isDarkHex, mix, BLACK_HEX, WHITE_HEX } from './layerColors';
import { type DrawOp, type GradientStop, layerFillOverride } from './layerDetails';
import { EDGE_STROKE_DP, wingDivider } from './patternGeometry';
import { type FonOutline, fonOutline, type LayerPlacement, type Point, quadPoint, tulGatherOutlines } from './productLayerGeometry';

/** Saydamlık grubu `opacity`; `lines` grubun dışında, tam opak. */
export interface FabricSurface {
  opacity: number;
  fill: DrawOp[];
  lines: DrawOp[];
}

const TUL_FLAT_OPACITY = 0.45;
const TUL_TIED_OPACITY = 0.8;

const STRIPS_PER_FOLD = 8;
/** Kıvrımlar eşit genişlikte görünmesin. */
const FOLD_WEIGHTS = [1, 0.82, 1.14, 0.92, 1.08, 0.86];
const FOLD_PHASE_RAD = 0.5;
/** Komşu çokgenler arasında beyaz dikiş kalmasın: en az bu oran, en az bu dp bindirme. */
const OVERLAP_RATIO = 0.004;
const OVERLAP_DP = 0.4;
/** Bağlı kenarın her eğri parçasında örnek sayısı. */
const CURVE_STEPS = 16;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Kumaşın gölge derinliği ve panel genişliğine göre kıvrım sayısı. */
interface Weave {
  color: string;
  depth: number;
  folds: (partWidth: number, parts: number) => number;
}

function weaveOf(placement: LayerPlacement, tied: boolean): Weave {
  const chosen = layerFillOverride(placement);
  switch (placement.type) {
    case 'fon':
      return { color: chosen ?? DOC_COLORS.fonFill, depth: 1, folds: (width) => clamp(Math.round(width / 20), 4, 10) };
    case 'guneslik':
      return { color: chosen ?? DOC_COLORS.guneslikFill, depth: 0.45, folds: () => 7 };
    default:
      return {
        color: chosen ?? WHITE_HEX,
        depth: tied ? 0.8 : 0.75,
        // İki yana bağlıda parça başına az kıvrım: toplam işlem sınırda kalır.
        folds: (width, parts) => clamp(Math.round(width / 14), tied ? (parts > 1 ? 3 : 4) : 5, tied ? (parts > 1 ? 8 : 16) : 24),
      };
  }
}

/** `index`inci şeridin tonu (0-7): kıvrımın aydınlık ve gölge yüzü. */
function stripColor({ color, depth }: Weave, index: number): string {
  const dark = isDarkHex(color);
  const wave = Math.sin(((index + 0.5) / STRIPS_PER_FOLD) * 2 * Math.PI + FOLD_PHASE_RAD);
  return wave > 0 ? mix(color, WHITE_HEX, (dark ? 0.3 : 0.42) * wave * depth) : mix(color, BLACK_HEX, (dark ? 0.45 : 0.26) * -wave * depth);
}

interface Strip {
  index: number;
  from: number;
  to: number;
}

/** `count` kıvrımın şeritleri: dış kenardan (0) iç kenara (1) oran aralıkları. */
function strips(count: number): Strip[] {
  const weights = Array.from({ length: count }, (_, i) => FOLD_WEIGHTS[i % FOLD_WEIGHTS.length]);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let start = 0;
  return weights.flatMap((weight) => {
    const share = weight / total;
    const base = start;
    start += share;
    return Array.from({ length: STRIPS_PER_FOLD }, (_, index) => ({
      index,
      from: base + (share * index) / STRIPS_PER_FOLD,
      to: base + (share * (index + 1)) / STRIPS_PER_FOLD,
    }));
  });
}

/** Düz kumaş: durak her şeridin ortasında; sağ tarafta aynalanır. */
function flatGradient(placement: LayerPlacement, weave: Weave): DrawOp {
  const { x, y, width, height } = placement;
  const stops: GradientStop[] = strips(weave.folds(width, 1)).map((strip) => ({ offset: (strip.from + strip.to) / 2, hex: stripColor(weave, strip.index) }));
  const mirrored = placement.side === 'right' ? stops.map((stop) => ({ ...stop, offset: 1 - stop.offset })).reverse() : stops;
  return { op: 'gradient', x, y, width, height, direction: 'horizontal', stops: mirrored };
}

/** Bağlı kumaşın yatay kesitleri: her `y`de dış ve iç kenarın x'i. */
function crossSections(outline: FonOutline): { y: number; outer: number; inner: number }[] {
  const points: Point[] = outline.inner.flatMap((piece, pieceIndex) =>
    Array.from({ length: CURVE_STEPS + (pieceIndex === 0 ? 1 : 0) }, (_, i) =>
      quadPoint(piece.from, piece.control, piece.to, (i + (pieceIndex === 0 ? 0 : 1)) / CURVE_STEPS)
    )
  );
  return points.map((point) => ({ y: point.y, outer: outline.topOuter.x, inner: point.x }));
}

type Sections = ReturnType<typeof crossSections>;

/** Dış kenardan `ratio` uzaklığındaki eğri, üstten alta. */
const curveAt = (sections: Sections, ratio: number): Point[] => sections.map(({ y, outer, inner }) => ({ x: outer + (inner - outer) * ratio, y }));

const between = (sections: Sections, from: number, to: number): Point[] => [...curveAt(sections, from), ...curveAt(sections, to).reverse()];

/** Taban + şeritler. Aynı tonlu şeritler art arda gelir (tek yola toplanır). */
function tiedFill(outline: FonOutline, weave: Weave, parts: number): DrawOp[] {
  const sections = crossSections(outline);
  const width = Math.abs(outline.topInner.x - outline.topOuter.x);
  const overlap = width > 0 ? Math.max(OVERLAP_RATIO, OVERLAP_DP / width) : 0;
  const ordered = strips(weave.folds(width, parts)).sort((a, b) => a.index - b.index);
  return [
    { op: 'polygon', hex: weave.color, points: between(sections, 0, 1) },
    ...ordered.map((strip): DrawOp => ({ op: 'polygon', hex: stripColor(weave, strip.index), points: between(sections, strip.from, Math.min(strip.to + overlap, 1)) })),
  ];
}

const BAND_HEIGHT_DP = 8;
const BAND_OVERHANG_DP = 2;

/** Bağ hizasında koyu ton bant: dış kenardan bağın biraz içine. */
function tieBand(outline: FonOutline, color: string): DrawOp {
  const waist = outline.inner[0].to;
  const outer = outline.topOuter.x;
  const height = BAND_HEIGHT_DP * Math.min(1, (outline.bottomOuter.y - outline.topOuter.y) / 40);
  const reach = Math.abs(waist.x - outer);
  const width = reach + Math.min(BAND_OVERHANG_DP, Math.abs(outline.topInner.x - outer) - reach);
  return {
    op: 'rect',
    x: waist.x >= outer ? outer : outer - width,
    y: waist.y - height / 2,
    width,
    height,
    hex: mix(color, BLACK_HEX, 0.35),
    radius: Math.min(3, height / 2),
  };
}

function edgeLine(points: Point[], color: string, included: boolean): DrawOp {
  return {
    op: 'polyline',
    points: [...points, points[0]],
    color: 'frame',
    hex: mix(color, BLACK_HEX, 0.45),
    width: 0.9,
    opacity: 0.8,
    ...(included ? {} : { dash: true }),
  };
}

function rectCorners({ x, y, width, height }: LayerPlacement): Point[] {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** Toplama yolları: bağlı fonda tek, bağlı tülde bir ya da iki parça; düz kumaşta boş. */
function tiedOutlines(placement: LayerPlacement): FonOutline[] {
  if (placement.type === 'tul') return tulGatherOutlines(placement);
  if (placement.type !== 'fon') return [];
  const outline = fonOutline(placement);
  return outline.inner.length > 1 ? [outline] : [];
}

export function fabricSurface(placement: LayerPlacement): FabricSurface {
  const outlines = tiedOutlines(placement);
  const tied = outlines.length > 0;
  const weave = weaveOf(placement, tied);
  const opacity = placement.type !== 'tul' ? 1 : tied ? TUL_TIED_OPACITY : TUL_FLAT_OPACITY;
  const divider = wingDivider(placement);
  const dividerLine: DrawOp[] =
    divider === null ? [] : [{ op: 'line', p1: { x: divider.x, y: divider.y1 }, p2: { x: divider.x, y: divider.y2 }, color: 'pattern', width: EDGE_STROKE_DP }];
  if (!tied) {
    return { opacity, fill: [flatGradient(placement, weave)], lines: [edgeLine(rectCorners(placement), weave.color, placement.included), ...dividerLine] };
  }
  return {
    opacity,
    fill: outlines.flatMap((outline) => [...tiedFill(outline, weave, outlines.length), tieBand(outline, weave.color)]),
    lines: outlines.map((outline) => edgeLine(between(crossSections(outline), 0, 1), weave.color, placement.included)),
  };
}
