import type { ProductLayer, ProductType, WidthSegment } from '../../../domain/types';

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

/**
 * Bir katmanın çizim biçimi. Tip başına şekil DEĞİL — **şekil ailesi**:
 * geometri aynı, doku farklı (dokuyu Skia component'i seçer).
 */
export type LayerShape =
  /** Gövde boyunca dikey panel — fon (taralı), tül ve toplama (sade). */
  | 'panel'
  /** Gövdenin ortasında kutu — stor, plise. */
  | 'box'
  /** Üstte çizgi + ayak noktaları — korniş. */
  | 'rail';

export interface LayerPlacement {
  id: string;
  type: ProductType;
  shape: LayerShape;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Tip başına şekil ailesi ve kutu oranları.
 *
 * Oranlar **tasarımın kendi örneklerinden**, her tip kendi örneğinden
 * (göz kararı ya da ikisinin ortalaması değil — CLAUDE.md kuralı 8):
 * - `stor`: `150/320` geniş, `96/250` yüksek (tasarım satır 139-141).
 * - `plise`: `140/240` geniş, `112/214` yüksek (tasarım satır 205-207).
 *
 * `tul` ve `toplama` hiçbir kaynakta çizilmemiş (contract §7i açık sorusu);
 * yeni bir sektör görseli uydurmak yerine `fon`un geometrisini dokusuz
 * kullanıyorlar — "burada, şurada bir X var" demeye yetiyor.
 */
const SHAPE_BY_TYPE: Record<ProductType, { shape: LayerShape; widthRatio?: number; heightRatio?: number }> = {
  tul: { shape: 'panel' },
  fon: { shape: 'panel' },
  stor: { shape: 'box', widthRatio: 150 / 320, heightRatio: 96 / 250 },
  plise: { shape: 'box', widthRatio: 140 / 240, heightRatio: 112 / 214 },
  kornis: { shape: 'rail' },
  toplama: { shape: 'panel' },
};

/**
 * Korniş çizgisinin gövdenin üst kenarından uzaklığı (dp). Contract bir değer
 * vermiyor — F0-8 yalnız "üst çizgi + ayak noktaları" diyor; bu sayı DEV
 * kararı, çizginin üst kenara yapışmaması için.
 */
const RAIL_OFFSET = 10;

/**
 * Ürün katmanlarının tuvaldeki yerleşimini hesaplar (F0-8, F0-9 — contract §7i).
 *
 * Sözleşme:
 * - **Konumu `null` olan katman ÇİZİLMEZ** (listeden düşer). Parçası silinmiş
 *   demektir; nereye çizileceği bilinmiyor ve tahmin edilmez.
 * - `fullWidth` → gövdenin tamamı. `segment` → o parçanın yatay aralığı;
 *   parça bulunamazsa (eşitleme henüz çalışmadıysa) katman yine çizilmez.
 * - Sonuç piksel taşımaz sanılmasın: bu fonksiyon bilinçli olarak PİKSEL
 *   çalışır — çağıran `WindowFrame` ölçülmüş tuval koordinatlarını verir.
 *   Domain katmanında değil, bu yüzden `domain/` altında değil.
 *
 * Gövde ölçülmemişse (ilk kare) boş liste döner — sıfır boyutlu şekil çizilmez.
 */
export function productLayerPlacements(
  layers: readonly ProductLayer[],
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect
): LayerPlacement[] {
  const bodyWidth = body.right - body.left;
  const bodyHeight = body.bottom - body.top;
  if (bodyWidth <= 0 || bodyHeight <= 0) return [];

  const placements: LayerPlacement[] = [];

  for (const layer of layers) {
    if (layer.position === null) continue;

    let extentLeft = body.left;
    let extentWidth = bodyWidth;

    if (layer.position.kind === 'segment') {
      const { segmentId } = layer.position;
      const index = segments.findIndex((segment) => segment.id === segmentId);
      const range = segmentRanges[index];
      if (index === -1 || range === undefined) continue;
      extentLeft = Math.max(range.left, body.left);
      extentWidth = Math.min(range.left + range.width, body.right) - extentLeft;
      if (extentWidth <= 0) continue;
    }

    const { shape, widthRatio, heightRatio } = SHAPE_BY_TYPE[layer.type];

    if (shape === 'box') {
      const width = extentWidth * (widthRatio ?? 1);
      const height = bodyHeight * (heightRatio ?? 1);
      placements.push({
        id: layer.id,
        type: layer.type,
        shape,
        x: extentLeft + (extentWidth - width) / 2,
        y: body.top + (bodyHeight - height) / 2,
        width,
        height,
      });
      continue;
    }

    if (shape === 'rail') {
      placements.push({
        id: layer.id,
        type: layer.type,
        shape,
        x: extentLeft,
        y: body.top + RAIL_OFFSET,
        width: extentWidth,
        height: 0,
      });
      continue;
    }

    placements.push({
      id: layer.id,
      type: layer.type,
      shape,
      x: extentLeft,
      y: body.top,
      width: extentWidth,
      height: bodyHeight,
    });
  }

  return placements;
}
