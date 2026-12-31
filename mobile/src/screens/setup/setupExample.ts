import { activeFabrics, fabricLabel, fabricUnitLabel, type Fabric, type PleatType, type ShopSettings } from '@shared/domain/catalog';
import { formatMeasurement } from '@shared/domain/measurement';
import { formatMoney, formatQuantity, lineTotal, suggestedQuantity } from '@shared/domain/pricing';
import type { ProductLayer } from '@shared/domain/types';

/** Kurulumun son sayfasındaki örnek hesap: perdecinin kendi sayılarıyla bir pencere. Eksik bilgi `?`. */

export const EXAMPLE_WIDTH_CM = 200;
export const EXAMPLE_HEIGHT_CM = 260;

export interface ExampleBill {
  mechanical: boolean;
  rows: { label: string; value: string }[];
  total: string;
  complete: boolean;
}

/** İlk eklenen pile türü (kurulumdaki sıra). */
export const firstPleat = (pleatTypes: readonly PleatType[]): PleatType | null =>
  [...pleatTypes].filter((pleat) => pleat.archivedAt === null).sort((a, b) => a.sortIndex - b.sortIndex)[0] ?? null;

/** İlk kumaş ya da mekanik kaydı: kurulumda eklenen ürün. */
export const firstProduct = (fabrics: readonly Fabric[]): Fabric | null =>
  activeFabrics(fabrics)
    .filter((fabric) => fabric.category === 'fabric' || fabric.category === 'mechanical')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0] ?? null;

export function exampleBill(fabrics: readonly Fabric[], pleatTypes: readonly PleatType[], settings: ShopSettings): ExampleBill {
  const product = firstProduct(fabrics);
  const mechanical = product?.category === 'mechanical';
  const pleat = firstPleat(pleatTypes);
  const defaultUnit = mechanical ? 'm2' : 'mt';
  const layer = {
    id: 'example',
    type: mechanical ? 'stor' : 'tul',
    width: EXAMPLE_WIDTH_CM,
    height: EXAMPLE_HEIGHT_CM,
    pricing: { pleatTypeId: mechanical ? null : (pleat?.id ?? null), unit: product === null || product.unit === defaultUnit ? null : product.unit },
  } as unknown as ProductLayer;
  const quantity = suggestedQuantity(layer, { widthSegments: [], productLayers: [layer] }, pleatTypes, settings);
  const unitPrice = product?.unitPrice ?? null;
  const total = lineTotal({ quantity, unitPrice });
  const amount = quantity === null ? '?' : formatQuantity(quantity, defaultUnit);
  const allowance = settings.fabricAllowanceCm;

  const measure = mechanical
    ? [{ label: `${EXAMPLE_WIDTH_CM} cm × ${EXAMPLE_HEIGHT_CM} cm`, value: amount }]
    : [
        {
          label: pleat === null ? 'Pile' : `${EXAMPLE_WIDTH_CM} cm × ${formatMeasurement(pleat.ratio)} (${pleat.name})`,
          value: pleat === null ? '?' : `${formatMeasurement(EXAMPLE_WIDTH_CM * pleat.ratio)} cm`,
        },
        { label: 'Kumaş payı', value: allowance === null ? '?' : `${formatMeasurement(allowance)} cm` },
        { label: 'Kumaş miktarı', value: amount },
      ];
  const price = {
    label: product === null ? 'Birim fiyat' : fabricLabel(product),
    value: product === null || unitPrice === null ? '?' : `${formatMoney(unitPrice)} / ${fabricUnitLabel(product.unit)}`,
  };

  return { mechanical, rows: [...measure, price], total: total === null ? '?' : formatMoney(total), complete: total !== null };
}
