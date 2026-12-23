import { isMechanicalType } from '../domain/productTypes';
import { type BodyRect, type LayerPlacement, pairFullBox, type Point } from './productLayerGeometry';

/**
 * Katman desenleri, zincir ve "dahil değil" sabitleri + saf koordinat
 * fonksiyonları (Teslim C2). Skia çizeri (`ProductLayerShapes`) ve C3'te SVG
 * çizeri AYNI fonksiyonlardan koordinat alır; ikinci hesap yazılmaz.
 * Değerler PM'in (tasarımda karşılığı yok): contract C-b…C-e.
 */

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
export { RUSTIK_KNOB_INNER_RATIO, RUSTIK_KNOB_RADIUS_DP, RUSTIK_RADIUS_DP, RUSTIK_ROD_WIDTH_DP } from './productLayerGeometry';
