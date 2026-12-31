import { activeFabrics, fabricLabel, fabricUnitLabel, type Fabric, type PleatType, type ShopSettings } from '@shared/domain/catalog';
import { formatMeasurement } from '@shared/domain/measurement';
import { formatMoney, formatQuantity, lineTotal, suggestedQuantity } from '@shared/domain/pricing';
import type { ProductLayer } from '@shared/domain/types';

/** Kurulumun son sayfasındaki örnek hesap: perdecinin kendi sayılarıyla bir pencere. Eksik bilgi `?`. */

export const EXAMPLE_WIDTH_CM = 200;
export const EXAMPLE_HEIGHT_CM = 260;

/** Henüz kaydedilmemiş, yazılmakta olan geçerli değerler; verilmeyen alan kayıttan okunur. */
export interface ExampleDraft {
  pleat?: { name: string; ratio: number };
  allowanceCm?: number | null;
  product?: Pick<Fabric, 'category' | 'brand' | 'model' | 'color' | 'unit' | 'unitPrice'>;
}

export interface ExampleBill {
  mechanical: boolean;
  /** Hesaba giren pile ve pay: resim ve çubuklar aynı sayıları çizer. */
  pleat: { name: string; ratio: number } | null;
  allowanceCm: number | null;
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

export function exampleBill(
  fabrics: readonly Fabric[],
  pleatTypes: readonly PleatType[],
  settings: ShopSettings,
  draft: ExampleDraft = {}
): ExampleBill {
  const product = draft.product ?? firstProduct(fabrics);
  const mechanical = product?.category === 'mechanical';
  const pleat: PleatType | null =
    draft.pleat === undefined
      ? firstPleat(pleatTypes)
      : { ...draft.pleat, id: 'example-pleat', sortIndex: 0, archivedAt: null };
  const allowance = draft.allowanceCm === undefined ? settings.fabricAllowanceCm : draft.allowanceCm;
  const defaultUnit = mechanical ? 'm2' : 'mt';
  const layer = {
    id: 'example',
    type: mechanical ? 'stor' : 'tul',
    width: EXAMPLE_WIDTH_CM,
    height: EXAMPLE_HEIGHT_CM,
    pricing: { pleatTypeId: mechanical ? null : (pleat?.id ?? null), unit: product === null || product.unit === defaultUnit ? null : product.unit },
  } as unknown as ProductLayer;
  const quantity = suggestedQuantity(layer, { widthSegments: [], productLayers: [layer] }, pleat === null ? [] : [pleat], {
    ...settings,
    fabricAllowanceCm: allowance,
  });
  const unitPrice = product?.unitPrice ?? null;
  const total = lineTotal({ quantity, unitPrice });
  const amount = quantity === null ? '?' : formatQuantity(quantity, defaultUnit);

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
    label: product === null || product.model.trim() === '' ? 'Birim fiyat' : fabricLabel(product),
    value: product === null || unitPrice === null ? '?' : `${formatMoney(unitPrice)} / ${fabricUnitLabel(product.unit)}`,
  };

  return {
    mechanical,
    pleat: pleat === null ? null : { name: pleat.name, ratio: pleat.ratio },
    allowanceCm: allowance,
    rows: [...measure, price],
    total: total === null ? '?' : formatMoney(total),
    complete: total !== null,
  };
}
