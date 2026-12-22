import { isMechanicalType } from '../domain/productTypes';
import { OUTLINE_STROKE } from './windowWidth';
import { type BodyRect, type FonOutline, fonOutline, type LayerPlacement, pairFullBox, type Point, type QuadPiece, tulGatherOutlines } from './productLayerGeometry';

/**
 * Katman desenleri, zincir ve "dahil değil" sabitleri + saf koordinat
 * fonksiyonları (Teslim C2). Skia çizeri (`ProductLayerShapes`) ve C3'te SVG
 * çizeri AYNI fonksiyonlardan koordinat alır; ikinci hesap yazılmaz.
 * Değerler PM'in (tasarımda karşılığı yok): contract C-b…C-e.
 */

/** Tül dikey çizgi aralığı (dp): seyrek. */
export const TUL_LINE_SPACING_DP = 16;
/** Fon kıvrım çizgisi: üst genişlik bu değere bölünür, en az `FON_FOLD_MIN_COUNT`. */
export const FON_FOLD_SPACING_DP = 12;
export const FON_FOLD_MIN_COUNT = 3;
/** Zincir: kutu köşesinden içeri uzaklık, kutu yüksekliğine oranla uzunluk, uç nokta yarıçapı. */
export const CHAIN_INSET_DP = 4;
export const CHAIN_LENGTH_RATIO = 0.35;
export const CHAIN_DOT_RADIUS_DP = 3;
/** Tül storun çift zincirinde iki paralel çizgi arası (Revize AE): tek zincirden iki zincir varmış gibi. */
export const TUL_STOR_CHAIN_GAP_DP = 4;
/** Dahil olmayan katman: mevcut opaklıkla çarpılan ek opaklık, kesikli kenar (kesik, boşluk). */
export const EXCLUDED_OPACITY = 0.35;
export const EXCLUDED_DASH_DP = 4;
export const EXCLUDED_GAP_DP = 3;

export interface VerticalLine {
  x: number;
  y1: number;
  y2: number;
}

/** Tül çizgi aralığı (dp); diğer tiplerde desen yok (`null`). Güneşlik desensiz düz dolgu (C4-c). */
export function panelLineSpacing(type: LayerPlacement['type']): number | null {
  return type === 'tul' ? TUL_LINE_SPACING_DP : null;
}

/**
 * Tül kanatlarını ayıran kenar çizgisi (C4-b): ikinci ve sonraki kanatların sol
 * kenarında, tam yükseklikte. Tek tülde ve ilk kanatta yok.
 */
export function wingDivider(placement: Pick<LayerPlacement, 'wing' | 'x' | 'y' | 'height' | 'options'>): VerticalLine | null {
  if (placement.wing === undefined || placement.wing.index === 0) return null;
  // Toplamalı kanatta boşlukta çizgi kalmasın (Revize AC).
  if (typeof (placement.options as { gather?: unknown } | null | undefined)?.gather === 'string') return null;
  return { x: placement.x, y1: placement.y, y2: placement.y + placement.height };
}

/** `layerDrawList` öğesi: şekil, zincir ya da rustik noktaları. */
export interface DrawItem {
  kind: 'shape' | 'chain' | 'rustik';
  placement: LayerPlacement;
}

/** Şekil çizim sırası (Teslim AY2/AY2b), arkadan öne: duvar kağıdı, güneşlik (opak, en arkada), mekanikler, tül, fon. */
function shapeDrawRank(type: LayerPlacement['type']): number {
  if (type === 'duvar_kagidi') return 0;
  if (type === 'guneslik') return 1;
  if (isMechanicalType(type)) return 2;
  if (type === 'tul') return 3;
  return 4;
}

/**
 * Çizim sırası (C4-e, Teslim AY2), Skia, SVG ve PDF çizerinin ortak listesi, arkadan öne: şekiller (duvar kağıdı ->
 * güneşlik -> mekanikler -> tül -> fon; aynı türde `productLayerPlacements` sırası) -> zincirler (bütün kutulardan
 * sonra, alt alta satırlarda üsttekinin zinciri alttaki kutunun altında kalmasın) -> rustik noktaları.
 * Yalnız görünüm: dokunma önceliği `productLayerPlacements` sırasından ve `sortLayerIdsByHitPriority`den gelir.
 */
export function layerDrawList(placements: readonly LayerPlacement[], body: Pick<BodyRect, 'bottom'>): DrawItem[] {
  const shapes = placements
    .map((placement, index) => ({ placement, index }))
    .filter(({ placement }) => placement.type !== 'rustik')
    .sort((a, b) => shapeDrawRank(a.placement.type) - shapeDrawRank(b.placement.type) || a.index - b.index);
  return [
    ...shapes.map(({ placement }): DrawItem => ({ kind: 'shape', placement })),
    ...placements.filter((p) => chainShape(p, body) !== null).map((placement): DrawItem => ({ kind: 'chain', placement })),
    ...placements.filter((p) => p.type === 'rustik').map((placement): DrawItem => ({ kind: 'rustik', placement })),
  ];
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
export type QuadCurve = QuadPiece;

/** Bir kıvrım çizgisi: iç kenarın her parçasına karşılık gelen eğrilerin üst üste dizilmiş zinciri (üstten alta, uçlar birleşik). */
export type FonFold = QuadCurve[];

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * Fon kıvrım çizgileri (C-c, Revize AA): `n = max(3, floor(üst genişlik / 12))` çizgi; `i`inci çizgi `t = i / (n + 1)`
 * ile dış kenar ile iç kenar arasındaki doğrusal karışım, iç kenarın HER parçası için ayrı eğri (düz fonda bir,
 * bağlıda iki; bağ hizasında birleşir). Dış kenar düz iner: her iç parçanın karşılığı, parçanın y aralığında dikey
 * üçlüdür. Sağ fon `fonOutline` aynasından gelir, ayrıca aynalama yok. `placement.options` toplamayı verir.
 */
export function fonFoldLines(placement: {
  x: number;
  y: number;
  width: number;
  height: number;
  side?: LayerPlacement['side'];
  options?: LayerPlacement['options'];
}): FonFold[] {
  return outlineFoldLines(fonOutline(placement), Math.max(FON_FOLD_MIN_COUNT, Math.floor(placement.width / FON_FOLD_SPACING_DP)));
}

/** `count` kıvrım çizgisi: dış kenar ile iç kenar arasında `t = i / (count + 1)` doğrusal karışım (fon ve toplamalı tül ortak). */
function outlineFoldLines(outline: FonOutline, count: number): FonFold[] {
  const outerX = outline.topOuter.x;
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 1) / (count + 1);
    return outline.inner.map((piece): QuadCurve => ({
      from: mix({ x: outerX, y: piece.from.y }, piece.from, t),
      control: mix({ x: outerX, y: piece.control.y }, piece.control, t),
      to: mix({ x: outerX, y: piece.to.y }, piece.to, t),
    }));
  });
}

/** Toplamalı tülün bir parçası: yol ve kıvrım çizgileri (Skia ve SVG ortak). */
export interface TulGatherPart {
  outline: FonOutline;
  folds: FonFold[];
}

/**
 * Toplamalı tülün parçaları (Revize AC), `tulGatherOutlines` yollarıyla; kıvrım sayısı parça üst genişliğinin
 * `TUL_LINE_SPACING_DP` aralığına bölümü, en az `FON_FOLD_MIN_COUNT`. Toplama yoksa boş dizi.
 */
export function tulGatherParts(placement: Parameters<typeof tulGatherOutlines>[0]): TulGatherPart[] {
  return tulGatherOutlines(placement).map((outline) => ({
    outline,
    folds: outlineFoldLines(
      outline,
      Math.max(FON_FOLD_MIN_COUNT, Math.floor(Math.abs(outline.topInner.x - outline.topOuter.x) / TUL_LINE_SPACING_DP))
    ),
  }));
}

export interface ChainShape {
  x: number;
  /** Yalnız tül storun çift zincirinde (Revize AE): ikinci çizginin x'i (dış çizgiden içeri); nokta aynı `y2`de. */
  twinX?: number;
  y1: number;
  y2: number;
  dot: Point;
  radius: number;
}

/**
 * Zincir (C-d, Revize AE §E): kutunun seçilen köşesinden `CHAIN_INSET_DP` içeride, kutunun TEPESİNDEN başlayıp
 * altından aşağı kutu yüksekliğinin %35'i kadar sarkan çizgi, ucunda nokta.
 * Gövde altını (nokta dahil) geçmez, geçecekse kısalır. Yön yoksa ya da kutu
 * değilse `null`.
 *
 * Tül stor (Revize AE): zincir çiftin TAM kutusuna göre, kutunun tepesinden başlar, stor bölmesinin altından
 * `CHAIN_LENGTH_RATIO × tam kutu boyu` sarkar; `TUL_STOR_CHAIN_GAP_DP` aralıklı iki paralel çizgi (`twinX`, iç
 * çizgi). Tek zincir iki zincir gibi görünür. Stor bölmesi kendi zincirini çizmez (`null`).
 */
export function chainShape(
  placement: Pick<LayerPlacement, 'shape' | 'x' | 'y' | 'width' | 'height' | 'chainSide'> & Partial<Pick<LayerPlacement, 'type' | 'pairPart'>>,
  body: Pick<BodyRect, 'bottom'>
): ChainShape | null {
  if (placement.shape !== 'box' || !placement.chainSide) return null;
  const tulStor = placement.type === 'tul_stor';
  if (tulStor && placement.pairPart !== 'tul') return null;
  const box = tulStor ? pairFullBox(placement, placement.pairPart) : placement;
  const right = placement.chainSide === 'right';
  const x = right ? box.x + box.width - CHAIN_INSET_DP : box.x + CHAIN_INSET_DP;
  const bottom = box.y + box.height;
  const y1 = box.y;
  const y2 = Math.max(bottom, Math.min(bottom + box.height * CHAIN_LENGTH_RATIO, body.bottom - CHAIN_DOT_RADIUS_DP));
  return {
    x,
    ...(tulStor ? { twinX: right ? x - TUL_STOR_CHAIN_GAP_DP : x + TUL_STOR_CHAIN_GAP_DP } : {}),
    y1,
    y2,
    dot: { x, y: y2 },
    radius: CHAIN_DOT_RADIUS_DP,
  };
}

/**
 * Tuval çizim sabitleri (dp) — Skia ve SVG çizerinin ortak okuduğu tek yer.
 * Hat kalınlıkları tasarımdan (kutu kenarı 2px, panel yan kenarı 1px).
 */
export const BOX_STROKE_DP = 2;
export const EDGE_STROKE_DP = 1;
/** Tül ve fonun opaklığı (§3g-2/4, §3i-E3/2): tek sabit, iki katman. */
export const CURTAIN_OPACITY = 0.5;
/** Fon (Teslim F1): rozet renkleriyle belirgin; mekanik kutuların üstünde çizildiği için tülden daha opak. */
export const FON_OPACITY = 0.75;
/** Fon kıvrım çizgilerinin opaklığı (fon grubunun içinde, ayrıca). */
export const FON_FOLD_OPACITY = 0.45;
/** Fon dış hattı: `EDGE_STROKE_DP` × 1,5. */
export const FON_EDGE_STROKE_DP = EDGE_STROKE_DP * 1.5;
/** 45° tarama periyodu ve şerit kalınlığı (tasarım satır 205: 7px/7px). */
export const DIAGONAL_STRIPE_PERIOD_DP = 14;
export const DIAGONAL_STRIPE_WIDTH_DP = 7;
/** Jaluzi çizgilerinin aralığı: kutu yüksekliğinin %10'u (§3g). */
export const JALUZI_LINE_SPACING_RATIO = 0.1;

export interface Segment2D {
  p1: Point;
  p2: Point;
}

type Box = { x: number; y: number; width: number; height: number };

/** Plise 45° şeritleri (kutuya kırpılmadan); sol üstten sağ alta, köşegen uzunluğu kadar. */
export function pliseStripeLines(box: Box): Segment2D[] {
  const lines: Segment2D[] = [];
  const span = box.width + box.height;
  for (let offset = -box.height; offset < span; offset += DIAGONAL_STRIPE_PERIOD_DP) {
    lines.push({
      p1: { x: box.x + offset, y: box.y },
      p2: { x: box.x + offset + box.height, y: box.y + box.height },
    });
  }
  return lines;
}

/** Jaluzinin yatay çizgileri: kutu yüksekliğinin %10'u aralıkla, kenarlar hariç. */
export function jaluziLines(box: Box): Segment2D[] {
  return Array.from({ length: Math.round(1 / JALUZI_LINE_SPACING_RATIO) - 1 }, (_, index) => {
    const y = box.y + box.height * JALUZI_LINE_SPACING_RATIO * (index + 1);
    return { p1: { x: box.x, y }, p2: { x: box.x + box.width, y } };
  });
}

/** Rustik noktasının yarıçapı = çerçeve hattı kalınlığı × 3 (Ölçü Modeli v2 §3g). */
export const RUSTIK_RADIUS_DP = OUTLINE_STROKE * 3;
/** Rustik çubuğunun kalınlığı (Teslim AZ): `RUSTIK_RADIUS_DP` × 1,2. */
export const RUSTIK_ROD_WIDTH_DP = RUSTIK_RADIUS_DP * 1.2;
/** Rustik uç başlığının yarıçapı (Teslim AZ): `RUSTIK_RADIUS_DP` × 1,5; `rustikCenters`/`rustikLine` buna göre çalışır. */
export const RUSTIK_KNOB_RADIUS_DP = RUSTIK_RADIUS_DP * 1.5;
/** Başlığın iç halkası, başlık yarıçapının oranı (Teslim AZ). */
export const RUSTIK_KNOB_INNER_RATIO = 0.4;
