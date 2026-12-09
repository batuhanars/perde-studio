import { layerFabricLines, type Fabric, type PleatType, type ProductVariant } from '@shared/domain/catalog';
import { quickCalcText } from '@shared/domain/layerCalc';
import { layerQuantityUnit, pricingAmountLine } from '@shared/domain/pricing';
import type { ProductLayer } from '@shared/domain/types';

/**
 * Satırın kumaş adı ve tutar satırı. Arşivli kumaş/pile/tür de adını gösterir (F7: `fabrics`/`pleatTypes`/`variants`
 * arşivlileri de tutar). Ad katalog kaydının etiketidir (AN6/26; tür adı ikinci satırda, `layerFabricLines`). Sağ panel satırı ve
 * perde hızlı menüsü (Teslim J7) AYNI modeli okur.
 */
export function pricingRowModel(
  layer: ProductLayer,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): { fabricName: string | null; amountLine: string; quickCalc: string } {
  const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
  const amountLine = pricingAmountLine(layer.pricing, layerQuantityUnit(layer), pleat?.name ?? null);
  return {
    fabricName: layerFabricLines(layer.pricing, fabrics, variants).name,
    amountLine,
    // Hızlı menünün "Fiyat Gir" kartı: ek kalemler dahil hesap formülü (AO1).
    quickCalc: quickCalcText(layer, pleat?.name ?? null),
  };
}
