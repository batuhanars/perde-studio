import type { FonChoice } from '../domain/productPicker';
import { createFon, createGuneslik, createMechanical, createMechanicalPair, createRustik, createTul, createWallpaper } from '../domain/product';
import { isMechanicalType, type ProductType } from '../domain/productTypes';
import type { ProductLayer } from '../domain/types';
import type { LayerPreview } from './layerPreview';
import { pairPartBox, productLayerPlacements } from './productLayerGeometry';

/**
 * Ürün türlerinin küçük örnek çizimi (Ürün Ekle kartları, Teslim BR): yeni görsel değil, tuvaldeki çizimin ta kendisi.
 * Örnek katman yeni eklenmiş ürünle aynıdır (seçeneksiz, renksiz). Sabit `SAMPLE_AREA`da üretilir, çağıran ölçekler. Saf.
 */
export type ProductSample = ProductType | 'fon_left' | 'fon_right' | 'fon_middle';

export const SAMPLE_AREA = { width: 176, height: 128 } as const;
const PADDING_DP = 6;
/** Mekanik kutunun genişliği, alanın genişliğine oran; altta zincirin sarkacağı yer kalır. */
const BOX_WIDTH_RATIO = 0.74;
const BOX_HEIGHT_RATIO = 0.76;

/** Fon tarafı seçiminin örneği: Sol, Sağ, Sol + Sağ ya da iç duvarın önündeki çift. */
export function fonChoiceSample(choice: FonChoice): ProductSample {
  if (choice.kind === 'side') return choice.side === 'left' ? 'fon_left' : 'fon_right';
  return choice.segmentId === undefined ? 'fon' : 'fon_middle';
}

function sampleLayers(sample: ProductSample): ProductLayer[] {
  switch (sample) {
    case 'tul':
      return [createTul()];
    case 'guneslik':
      return [createGuneslik()];
    case 'duvar_kagidi':
      return [createWallpaper()];
    case 'fon_left':
      return [createFon('left')];
    case 'fon_right':
      return [createFon('right')];
    case 'fon':
    case 'fon_middle':
      return [createFon('left'), createFon('right')];
    case 'rustik': {
      // Çubuk ancak atandığı perdeyle görünür (tuvaldeki kural).
      const fons = [createFon('left'), createFon('right')];
      return [...fons, createRustik(fons.map((fon) => fon.id))];
    }
    case 'tul_stor':
      return createMechanicalPair('tul_stor', null).map((layer) => ({ ...layer, chainSide: 'right' as const }));
    case 'stor':
      return [{ ...createMechanical('stor'), chainSide: 'right' }];
    default:
      return [createMechanical(sample)];
  }
}

export function productSamplePreview(sample: ProductSample): LayerPreview {
  const layers = sampleLayers(sample);
  const { width, height } = SAMPLE_AREA;

  if (isMechanicalType(sample)) {
    const body = { left: 0, top: 0, right: width, bottom: height };
    const box = { x: (width * (1 - BOX_WIDTH_RATIO)) / 2, y: PADDING_DP, width: width * BOX_WIDTH_RATIO, height: height * BOX_HEIGHT_RATIO };
    const placements = productLayerPlacements(layers, [], [], body, null).map((placement) => ({ ...placement, ...pairPartBox(box, placement.pairPart) }));
    return { placements, body, framed: false };
  }

  const body = { left: PADDING_DP, top: PADDING_DP, right: width - PADDING_DP, bottom: height - PADDING_DP };
  const middle = (body.left + body.right) / 2;
  const placements = productLayerPlacements(layers, [], [], body, null).map((placement) =>
    sample === 'fon_middle' ? { ...placement, x: placement.side === 'left' ? middle : middle - placement.width } : placement
  );
  return { placements, body, framed: true };
}
