import { glassOrdinal, isPairStart, isPaired, productPanelOrder } from './product';
import type { ProductLayer, Window } from './types';

/**
 * Sağ panelin "Ürünler" bölümü kuralları (Web D4a2: tablet `ProductsSection.tsx`ten taşındı). Tablet ve panel aynı birimleri çizer.
 */

/** Her zaman "Cam N" (§3j/4); 2+ camda `segmentId` bir cam olmak zorunda (§3j/1). */
export function glassPositionText(win: Pick<Window, 'widthSegments'>, segmentId: string | null): string {
  const ordinal = segmentId === null ? null : glassOrdinal(win.widthSegments, segmentId);
  return ordinal === null ? '' : `Cam ${ordinal}`;
}

/** Panel sırasındaki bir katman ve `productLayerLabels` içindeki sırası (etiket dizinine indeks). */
export interface PanelUnitItem {
  layer: ProductLayer;
  index: number;
}

/** Panel sırasını (`productPanelOrder`) kart birimlerine böler: başlangıç bölmesi ve hemen ardındaki eşi tek birim, diğerleri tek başına (Revize T3/3). */
export function panelUnits(layers: readonly ProductLayer[]): PanelUnitItem[][] {
  const ordered = productPanelOrder(layers);
  const units: PanelUnitItem[][] = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const item = ordered[i];
    const next = ordered[i + 1];
    if (isPairStart(item.layer) && next !== undefined && isPaired(item.layer) && isPaired(next.layer) && next.layer.pairId === item.layer.pairId) {
      units.push([item, next]);
      i += 1;
    } else {
      units.push([item]);
    }
  }
  return units;
}

/** Ölçü çiplerinin tonu: tül, güneşlik ve rustikte ölçü isteğe bağlı olduğundan boşken nötr, diğerlerinde kehribar `?` (§3g-4/1). */
export function sizeChipTone(layer: Pick<ProductLayer, 'type'>): 'neutral' | 'amber' {
  return layer.type === 'tul' || layer.type === 'guneslik' || layer.type === 'rustik' ? 'neutral' : 'amber';
}
