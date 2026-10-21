import { type BodyRect, fonOutline, type LayerPlacement, type Point } from './productLayerGeometry';

/**
 * Katman desenleri, zincir ve "dahil değil" sabitleri + saf koordinat
 * fonksiyonları (Teslim C2). Skia çizeri (`ProductLayerShapes`) ve C3'te SVG
 * çizeri AYNI fonksiyonlardan koordinat alır; ikinci hesap yazılmaz.
 * Değerler PM'in (tasarımda karşılığı yok): contract C-b…C-e.
 */

/** Tül dikey çizgi aralığı (dp): seyrek. */
export const TUL_LINE_SPACING_DP = 16;
/** Güneşlik dikey çizgi aralığı (dp): sık. */
export const GUNESLIK_LINE_SPACING_DP = 6;
/** Fon kıvrım çizgisi: üst genişlik bu değere bölünür, en az `FON_FOLD_MIN_COUNT`. */
export const FON_FOLD_SPACING_DP = 12;
export const FON_FOLD_MIN_COUNT = 3;
/** Zincir: kutu köşesinden içeri uzaklık, kutu yüksekliğine oranla uzunluk, uç nokta yarıçapı. */
export const CHAIN_INSET_DP = 4;
export const CHAIN_LENGTH_RATIO = 0.35;
export const CHAIN_DOT_RADIUS_DP = 3;
/** Dahil olmayan katman: mevcut opaklıkla çarpılan ek opaklık, kesikli kenar (kesik, boşluk). */
export const EXCLUDED_OPACITY = 0.35;
export const EXCLUDED_DASH_DP = 4;
export const EXCLUDED_GAP_DP = 3;

export interface VerticalLine {
  x: number;
  y1: number;
  y2: number;
}

/** Tül ve güneşlik çizgi aralığı (dp); diğer tiplerde desen yok (`null`). */
export function panelLineSpacing(type: LayerPlacement['type']): number | null {
  if (type === 'tul') return TUL_LINE_SPACING_DP;
  if (type === 'guneslik') return GUNESLIK_LINE_SPACING_DP;
  return null;
}

/**
 * Panelin dikdörtgenini kaplayan dikey çizgiler: sol kenardan `spacing` aralıkla,
 * iki kenar çizgisi HARİÇ (kenarı dikdörtgen çizer); hepsi panelin içinde.
 */
export function verticalPatternLines(rect: { x: number; y: number; width: number; height: number }, spacing: number): VerticalLine[] {
  const lines: VerticalLine[] = [];
  if (spacing <= 0) return lines;
  for (let k = 1; k * spacing < rect.width; k += 1) {
    lines.push({ x: rect.x + k * spacing, y1: rect.y, y2: rect.y + rect.height });
  }
  return lines;
}

/** İkinci derece Bézier parçası. */
export interface QuadCurve {
  from: Point;
  control: Point;
  to: Point;
}

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * Fon kıvrım çizgileri (C-c): `n = max(3, floor(üst genişlik / 12))` çizgi; `i`inci
 * çizgi `t = i / (n + 1)` ile dış kenar üçlüsü (üst, kontrol, alt; dış kenar düz
 * iner) ile iç kenar üçlüsü arasındaki doğrusal karışım. Sağ fon `fonOutline`
 * aynasından gelir, ayrıca aynalama yok.
 */
export function fonFoldLines(placement: { x: number; y: number; width: number; height: number; side?: LayerPlacement['side'] }): QuadCurve[] {
  const outline = fonOutline(placement);
  const outerControl: Point = { x: outline.topOuter.x, y: outline.control.y };
  const count = Math.max(FON_FOLD_MIN_COUNT, Math.floor(placement.width / FON_FOLD_SPACING_DP));
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) / (count + 1);
    return {
      from: mix(outline.topOuter, outline.topInner, t),
      control: mix(outerControl, outline.control, t),
      to: mix(outline.bottomOuter, outline.bottomInner, t),
    };
  });
}

export interface ChainShape {
  x: number;
  y1: number;
  y2: number;
  dot: Point;
  radius: number;
}

/**
 * Zincir (C-d): kutunun seçilen alt köşesinden `CHAIN_INSET_DP` içeride, kutunun
 * altından aşağı kutu yüksekliğinin %35'i kadar sarkan çizgi, ucunda nokta.
 * Gövde altını (nokta dahil) geçmez, geçecekse kısalır. Yön yoksa ya da kutu
 * değilse `null`.
 */
export function chainShape(placement: Pick<LayerPlacement, 'shape' | 'x' | 'y' | 'width' | 'height' | 'chainSide'>, body: Pick<BodyRect, 'bottom'>): ChainShape | null {
  if (placement.shape !== 'box' || !placement.chainSide) return null;
  const x = placement.chainSide === 'right' ? placement.x + placement.width - CHAIN_INSET_DP : placement.x + CHAIN_INSET_DP;
  const y1 = placement.y + placement.height;
  const y2 = Math.max(y1, Math.min(y1 + placement.height * CHAIN_LENGTH_RATIO, body.bottom - CHAIN_DOT_RADIUS_DP));
  return { x, y1, y2, dot: { x, y: y2 }, radius: CHAIN_DOT_RADIUS_DP };
}
