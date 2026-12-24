import type { ProductLayer, Window } from '../domain/types';
import { isMechanicalLayer, pairedLayer } from '../domain/product';
import { totalWidth } from '../domain/measurement';
import { type BodyRect, type LayerPlacement, pairPartBox, productLayerPlacements } from './productLayerGeometry';

/**
 * Tek perdenin önizleme çizimi (Seçenekler penceresi, Teslim BR): tuvaldeki aynı placement'lar, yalnız seçilen katman
 * (çiftse eşiyle) ve alanı dolduracak boyda. Çizici tuvaldekiyle aynıdır; burada yalnız yerleşim hesaplanır. Saf.
 */
export interface LayerPreview {
  placements: LayerPlacement[];
  body: BodyRect;
  /** Kumaş, rustik ve duvar kağıdında gövdenin çevresine pencere hattı çizilir (perdenin nerede durduğu görünsün). */
  framed: boolean;
}

/** Pencere hattının kalınlığı (dp). */
export const PREVIEW_FRAME_STROKE_DP = 1.5;
/** Alanın kenarında bırakılan pay (dp): motor silindiri üstte, zincir ve kanca altta bu payı kullanır. */
const PREVIEW_PADDING_DP = 16;
/** Ölçü yokken ya da uçtayken çizilen genişlik / yükseklik oranı sınırları. */
const DEFAULT_ASPECT = 1;
const MIN_ASPECT = 0.5;
const MAX_ASPECT = 1.8;
/** Tek başına çizilen fon tuvaldeki dar şeritten geniş durur: süsleri ve pilesi okunur. */
const PREVIEW_FON_WIDTH_RATIO = 0.5;

function aspectOf(width: number | null, height: number | null): number {
  if (width === null || height === null || width <= 0 || height <= 0) return DEFAULT_ASPECT;
  return Math.min(Math.max(width / height, MIN_ASPECT), MAX_ASPECT);
}

/** Alana ortalanmış, oranı korunmuş en büyük dikdörtgen. */
function fitRect(area: { width: number; height: number }, aspect: number): { x: number; y: number; width: number; height: number } {
  const maxWidth = Math.max(area.width - 2 * PREVIEW_PADDING_DP, 0);
  const maxHeight = Math.max(area.height - 2 * PREVIEW_PADDING_DP, 0);
  const width = Math.min(maxWidth, maxHeight * aspect);
  const height = width / aspect;
  return { x: (area.width - width) / 2, y: (area.height - height) / 2, width, height };
}

export function layerPreview(
  win: Pick<Window, 'productLayers' | 'widthSegments' | 'leftHeight' | 'rightHeight'>,
  layer: ProductLayer,
  area: { width: number; height: number },
  ribbonSpacingCm: number | null = null
): LayerPreview | null {
  if (area.width <= 2 * PREVIEW_PADDING_DP || area.height <= 2 * PREVIEW_PADDING_DP) return null;

  if (isMechanicalLayer(layer)) {
    const partner = pairedLayer(win.productLayers, layer);
    // Çizim sırası pencere listesindeki gibi: başlangıç bölmesi önce.
    const shown = win.productLayers.filter((candidate) => candidate.id === layer.id || candidate.id === partner?.id);
    const body = { left: 0, top: 0, right: area.width, bottom: area.height };
    const full = fitRect(area, aspectOf(layer.width, layer.height));
    const placements = productLayerPlacements(shown, [], [], body, null, undefined, ribbonSpacingCm).map((placement) => ({
      ...placement,
      ...pairPartBox(full, placement.pairPart),
    }));
    return { placements, body, framed: false };
  }

  const heights = [win.leftHeight, win.rightHeight].filter((height): height is number => height !== null);
  const rect = fitRect(area, aspectOf(totalWidth(win.widthSegments), heights.length === 0 ? null : Math.max(...heights)));
  const body = { left: rect.x, top: rect.y, right: rect.x + rect.width, bottom: rect.y + rect.height };
  // Rustik tek başına iki noktadır; atandığı perdelerle çizilir ki çubuğu görünsün.
  const shown =
    layer.type === 'rustik' ? win.productLayers.filter((candidate) => candidate.id === layer.id || layer.attachedLayerIds.includes(candidate.id)) : [layer];
  const placements = productLayerPlacements(shown, [], [], body, null).map((placement) => {
    if (placement.type !== 'fon' || layer.type !== 'fon') return placement;
    const width = rect.width * PREVIEW_FON_WIDTH_RATIO;
    return { ...placement, width, x: placement.side === 'left' ? body.left : body.right - width };
  });
  return { placements, body, framed: true };
}
