import { fabricLabel, type Fabric, type PleatType } from '../../../domain/catalog';
import { layerQuantityUnit, pricingAmountLine } from '../../../domain/pricing';
import type { ProductLayer } from '../../../domain/types';

/**
 * Satırın kumaş adı ve tutar satırı. Arşivli kumaş/pile de adını gösterir (F7: `fabrics`/`pleatTypes`
 * arşivlileri de tutar). Sağ panel satırı ve perde hızlı menüsü (Teslim J7) AYNI modeli okur.
 */
export function pricingRowModel(
  layer: ProductLayer,
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[]
): { fabricName: string | null; amountLine: string } {
  const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId);
  const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
  return {
    fabricName: fabric === undefined ? null : fabricLabel(fabric),
    amountLine: pricingAmountLine(layer.pricing, layerQuantityUnit(layer), pleat?.name ?? null),
  };
}
