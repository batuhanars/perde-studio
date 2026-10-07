import type { CurtainSide, Measurement, MechanicalProductType, ProductLayer, WidthSegment } from '../../../domain/types';

/** Pencere gövdesinin piksel dikdörtgeni (tuval koordinatlarında). */
export interface BodyRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Bir genişlik parçasının tuvaldeki yatay aralığı. */
export interface SegmentRange {
  left: number;
  width: number;
}

/** Bir katmanın çizim biçimi: gövde boyunca dikey panel (tül, fon) ya da ortada kutu (mekanikler). */
export type LayerShape = 'panel' | 'box';

export interface LayerPlacement {
  id: string;
  type: ProductLayer['type'];
  shape: LayerShape;
  /** Yalnız fonda: hangi kenara yaslı. */
  side?: CurtainSide;
  /** Yalnız fonda: köşelerde rüstik noktaları çizilsin mi. */
  hasRustik: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Fon panelinin gövde genişliğine oranı (Ölçü Modeli v2 §3g):
 * - fon genişliği ve pencere toplamı biliniyorsa `fon.width / total`,
 *   **0,5 ile sınırlı** (iki fon üst üste binmesin);
 * - bilinmiyorsa `FON_UNKNOWN_WIDTH_RATIO` (PM değeri, tasarımda
 *   karşılığı yok).
 */
export const FON_UNKNOWN_WIDTH_RATIO = 0.25;
export const FON_MAX_WIDTH_RATIO = 0.5;

export function fonPanelWidthRatio(fonWidth: Measurement, total: Measurement): number {
  if (fonWidth === null || total === null || total <= 0) return FON_UNKNOWN_WIDTH_RATIO;
  return Math.min(fonWidth / total, FON_MAX_WIDTH_RATIO);
}

/**
 * Mekanik kutuların oranları — **tasarımın kendi örneklerinden**, her tip
 * kendi örneğinden (CLAUDE.md kural 8): `stor` `150/320` geniş, `96/250`
 * yüksek (tasarım satır 139-141); `plise` `140/240`, `112/214` (satır
 * 205-207). `jaluzi` stor kutusunun ölçüsünü kullanır (§3g), yalnız yatay
 * çizgiler ekler.
 */
const BOX_RATIOS: Record<MechanicalProductType, { width: number; height: number }> = {
  stor: { width: 150 / 320, height: 96 / 250 },
  jaluzi: { width: 150 / 320, height: 96 / 250 },
  plise: { width: 140 / 240, height: 112 / 214 },
};

/**
 * Mekaniklerin yerleşebileceği yatay alan (§3g): ilk `glass` parçanın
 * solundan son `glass` parçanın sağına. Hiç cam yoksa gövdenin tamamı.
 * `segmentRanges` parçaların **çizilen** aralıkları (Tur B-d: orantı +
 * en küçük genişlik), ham ağırlıklar değil — kutu çiziminin gerçeği bu.
 */
export function mechanicalExtent(
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect
): { left: number; right: number } {
  let left: number | null = null;
  let right: number | null = null;

  segments.forEach((segment, index) => {
    const range = segmentRanges[index];
    if (segment.kind !== 'glass' || range === undefined) return;
    if (left === null) left = range.left;
    right = range.left + range.width;
  });

  if (left === null || right === null) return { left: body.left, right: body.right };
  return { left: Math.max(left, body.left), right: Math.min(right, body.right) };
}

/** `count` eşit dilimin `index`inci aralığı. */
export function equalSlice(
  extent: { left: number; right: number },
  count: number,
  index: number
): { left: number; width: number } {
  const width = (extent.right - extent.left) / count;
  return { left: extent.left + width * index, width };
}

/**
 * Ürün katmanlarının tuvaldeki yerleşimini hesaplar (Ölçü Modeli v2 §3g).
 * Sonuç **çizim sırasında**: tül → fon → mekanikler (alttan üste).
 *
 * - Tül: gövdenin tam genişliği (duvar dahil, tül duvara taşabilir), tam yükseklik.
 * - Fon: tam yükseklik, `fonPanelWidthRatio` × gövde genişliği; sol fon sol
 *   kenara, sağ fon sağ kenara yaslı. Oran gövdenin dp genişliğine uygulanır
 *   (parça çizimi orantısız olsa bile).
 * - Mekanikler: `mechanicalExtent` alanı mekanik sayısı kadar eşit dilime
 *   bölünür, her biri kendi diliminde bugünkü kutu oranlarıyla ortalanır.
 *   Ürün ölçüsü çizim boyutunu değiştirmez.
 *
 * Piksel çalışır — çağıran `WindowFrame` ölçülmüş tuval koordinatlarını
 * verir. Gövde ölçülmemişse (ilk kare) boş liste döner.
 */
export function productLayerPlacements(
  layers: readonly ProductLayer[],
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect,
  total: Measurement
): LayerPlacement[] {
  const bodyWidth = body.right - body.left;
  const bodyHeight = body.bottom - body.top;
  if (bodyWidth <= 0 || bodyHeight <= 0) return [];

  const tuls: LayerPlacement[] = [];
  const fons: LayerPlacement[] = [];
  const mechanicals: LayerPlacement[] = [];

  const mechanicalLayers = layers.filter((layer) => layer.type !== 'tul' && layer.type !== 'fon');
  const extent = mechanicalExtent(segments, segmentRanges, body);
  let mechanicalIndex = 0;

  for (const layer of layers) {
    if (layer.type === 'tul') {
      tuls.push({
        id: layer.id,
        type: 'tul',
        shape: 'panel',
        hasRustik: false,
        x: body.left,
        y: body.top,
        width: bodyWidth,
        height: bodyHeight,
      });
    } else if (layer.type === 'fon') {
      const width = bodyWidth * fonPanelWidthRatio(layer.width, total);
      fons.push({
        id: layer.id,
        type: 'fon',
        shape: 'panel',
        side: layer.side,
        hasRustik: layer.hasRustik,
        x: layer.side === 'left' ? body.left : body.right - width,
        y: body.top,
        width,
        height: bodyHeight,
      });
    } else {
      const slice = equalSlice(extent, mechanicalLayers.length, mechanicalIndex);
      mechanicalIndex += 1;
      const ratios = BOX_RATIOS[layer.type];
      const width = slice.width * ratios.width;
      const height = bodyHeight * ratios.height;
      mechanicals.push({
        id: layer.id,
        type: layer.type,
        shape: 'box',
        hasRustik: false,
        x: slice.left + (slice.width - width) / 2,
        y: body.top + (bodyHeight - height) / 2,
        width,
        height,
      });
    }
  }

  return [...tuls, ...fons, ...mechanicals];
}
