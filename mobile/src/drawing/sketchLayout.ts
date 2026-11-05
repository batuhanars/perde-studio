import type { ProductOptions } from '../domain/productOptions';
import type { CurtainSide, Measurement, PairPart, ProductLayer, WidthSegment } from '../domain/types';
import { bodyHeightFactor, isMechanicalType, mechanicalRows } from '../theme/mechanicalRows';
import { type BodyRect, type LayerPlacement, productLayerPlacements } from './productLayerGeometry';

/**
 * PDF pencere çizimi yerleşimi (Teslim C3): tuvaldeki `productLayerPlacements`
 * AYNEN çalışır, yalnız "tuval" küçük bir referans gövdedir ve sonuç tek ölçek
 * sabitiyle PDF birimlerine çevrilir. Yerleşim, etiket sığması ve desen
 * geometrisi dp cinsinden hesaplanır (tuvalle aynı kural), ikinci hesap yok.
 */

/**
 * Tuval → PDF ölçeği: 1 dp = `SKETCH_SCALE` PDF (viewBox) birimi. Etiket yazısı
 * (12 dp) bu oranla ~6,6 birim olur; hat, desen aralığı, zincir, nokta
 * hepsi dp değerinin bu sabitle çarpımıdır, ayrı sayı yazılmaz.
 */
export const SKETCH_SCALE = 0.55;

/** Katmanın yerleşim için gereken alanları (`SketchLayer` bunu karşılar). */
export interface PlacementSource {
  id: string;
  type: ProductLayer['type'];
  side?: CurtainSide;
  segmentId: string | null;
  chainSide: CurtainSide | null;
  included: boolean;
  width: Measurement;
  /** Yalnız mekanikte (Teslim Z): kutu boyu oranı için katman yüksekliği. */
  height?: Measurement;
  /** Yalnız rustikte (H7). */
  attachedLayerIds?: string[];
  /** Yalnız mekanikte: bitişik bölme çifti (L3). */
  pairId?: string | null;
  pairPart?: PairPart | null;
  /** Seçenekler (Teslim Revize M1); çizim detayları okur. */
  options?: ProductOptions;
}

/** Bir genişlik parçasının PDF birimleriyle gövde-yerel yatay aralığı. */
export interface SketchPieceRange {
  id: string;
  kind: WidthSegment['kind'];
  left: number;
  width: number;
}

export interface SketchLayout {
  /** Referans (dp) uzayında yerleşimler: tuvaldekiyle aynı çıktı biçimi. */
  placements: LayerPlacement[];
  /** Referans gövde (dp); sol üst köşe (0, 0). */
  body: BodyRect;
  /** Mekanik satır sayısı ve `bodyHeightFactor`ı. */
  rowCount: number;
  heightFactor: number;
}

/** Mekanik satır sayısı (tür başına bir satır). */
export function sketchRowCount(layers: readonly Pick<PlacementSource, 'type' | 'segmentId' | 'pairPart'>[]): number {
  return mechanicalRows(layers.filter((layer) => isMechanicalType(layer.type))).length;
}

/**
 * `bodyWidth`/`baseBodyHeight` PDF birimi (tek satırlı gövde); gövde yüksekliği
 * `baseBodyHeight × bodyHeightFactor(satır sayısı)` (tuvaldeki kural).
 */
export function sketchLayout(
  layers: readonly PlacementSource[],
  pieces: readonly SketchPieceRange[],
  total: Measurement,
  bodyWidth: number,
  baseBodyHeight: number,
  windowHeights?: { leftHeight: Measurement; rightHeight: Measurement },
  ribbonSpacingCm: number | null = null
): SketchLayout {
  const rowCount = sketchRowCount(layers);
  const heightFactor = bodyHeightFactor(rowCount);
  const body: BodyRect = {
    left: 0,
    top: 0,
    right: bodyWidth / SKETCH_SCALE,
    bottom: (baseBodyHeight * heightFactor) / SKETCH_SCALE,
  };
  // Yerleşim fonksiyonu yalnız bu alanları okur; tam `ProductLayer` kurmaya gerek yok.
  const productLayers = layers.map((layer) => ({ ...layer })) as unknown as ProductLayer[];
  const segments = pieces.map((piece, index) => ({ id: piece.id, kind: piece.kind, sortIndex: index, width: null, note: null })) as WidthSegment[];
  const ranges = pieces.map((piece) => ({ left: piece.left / SKETCH_SCALE, width: piece.width / SKETCH_SCALE }));
  return {
    placements: productLayerPlacements(productLayers, segments, ranges, body, total, windowHeights, ribbonSpacingCm),
    body,
    rowCount,
    heightFactor,
  };
}
