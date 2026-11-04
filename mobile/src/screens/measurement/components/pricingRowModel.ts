import { layerFabricLines, type Fabric, type PleatType, type ProductVariant } from '../../../domain/catalog';
import { layerQuantityUnit, pricingAmountLine } from '../../../domain/pricing';
import type { ProductLayer } from '../../../domain/types';

/**
 * Satırın kumaş adı ve tutar satırı. Arşivli kumaş/pile/tür de adını gösterir (F7: `fabrics`/`pleatTypes`/`variants`
 * arşivlileri de tutar). Tür seçiliyse ad türün adıdır (Revize V2), kayıt adı panelde yazılmaz. Sağ panel satırı ve
 * perde hızlı menüsü (Teslim J7) AYNI modeli okur.
 */
export function pricingRowModel(
  layer: ProductLayer,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  variants: readonly ProductVariant[] = []
): { fabricName: string | null; amountLine: string } {
  const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
  return {
    fabricName: layerFabricLines(layer.pricing, fabrics, variants).name,
    amountLine: pricingAmountLine(layer.pricing, layerQuantityUnit(layer), pleat?.name ?? null),
  };
}
