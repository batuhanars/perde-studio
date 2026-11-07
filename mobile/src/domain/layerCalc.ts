import { addonTotal, formatMoney, formatMoneyAmount, formatQuantity, layerQuantityUnit, layerTotal, lineTotal, pricingAmountLine } from './pricing';
import { productTypeLabel } from './productTypes';
import type { LayerAddon, ProductLayer, QuantityUnit } from './types';

/**
 * Katmanın hesap satırları (Teslim Revize AO1): fiyat penceresinin Hesap kartı, hızlı menünün "Fiyat Gir" kartı,
 * Sipariş Özeti, teklif ve föy AYNI fonksiyondan okur. Para kuralı değişmez: tutarlar `lineTotal` / `addonTotal`,
 * toplam `layerTotal`; burada yeniden toplanmaz.
 */

/** Tutarı olmayan (miktar ya da birim fiyat boş) satırın tutar yerindeki metin. */
export const UNCOUNTED_TEXT = 'toplama girmedi';
/** Birim fiyatı boş satırın fiyat yerindeki metin. */
export const NO_PRICE_TEXT = 'fiyat girilmedi';

export interface LayerCalcLine {
  /** Taban satırı için `null`, ek kalem satırı için kalemin kimliği. */
  addonId: string | null;
  /** Taban satırı için `null`. */
  source: LayerAddon['source'] | null;
  /** Taban: ürün tipinin adı ("Jaluzi"); ek kalem: kalem adı. */
  name: string;
  quantity: number | null;
  unit: QuantityUnit;
  unitPrice: number | null;
  /** `null` ise satır toplama girmez. */
  total: number | null;
  /** `total !== null`. Girmeyen satır görünür kalır. */
  counted: boolean;
  /** "5,00 m²" / "—" */
  quantityText: string;
  /** "950" / "fiyat girilmedi" */
  priceText: string;
  /** "4.750 TL" / "toplama girmedi" */
  totalText: string;
  /** "5,00 m² × 950 = 4.750 TL" */
  text: string;
}

export interface LayerCalc {
  /** Sıra: taban satırı, sonra `layer.addons` sırasıyla. */
  lines: LayerCalcLine[];
  /** `layerTotal(layer)`. */
  total: number;
  /** Toplama girmeyen satır sayısı (taban dahil). */
  uncounted: number;
}

function calcLine(
  base: Pick<LayerCalcLine, 'addonId' | 'source' | 'name' | 'quantity' | 'unit' | 'unitPrice'>,
  total: number | null
): LayerCalcLine {
  const quantityText = formatQuantity(base.quantity, base.unit);
  const priceText = base.unitPrice === null ? NO_PRICE_TEXT : formatMoneyAmount(base.unitPrice);
  const totalText = total === null ? UNCOUNTED_TEXT : formatMoney(total);
  return { ...base, total, counted: total !== null, quantityText, priceText, totalText, text: `${quantityText} × ${priceText} = ${totalText}` };
}

export function layerCalcLines(layer: ProductLayer): LayerCalc {
  const lines: LayerCalcLine[] = [
    calcLine(
      {
        addonId: null,
        source: null,
        name: productTypeLabel(layer.type),
        quantity: layer.pricing.quantity,
        unit: layerQuantityUnit(layer),
        unitPrice: layer.pricing.unitPrice,
      },
      lineTotal(layer.pricing)
    ),
  ];
  for (const addon of layer.addons) {
    lines.push(
      calcLine(
        { addonId: addon.id, source: addon.source, name: addon.name, quantity: addon.quantity, unit: addon.unit, unitPrice: addon.unitPrice },
        addonTotal(addon)
      )
    );
  }
  return { lines, total: layerTotal(layer), uncounted: lines.filter((line) => !line.counted).length };
}

/**
 * Hızlı menü "Fiyat Gir" kartının hesap satırı (AO1/3):
 * - sayılan ek kalem yok: `pricingAmountLine` aynen (pile adı dahil);
 * - 1-2 sayılan ek kalem: `4.750 + 6.250 = 11.000 TL`;
 * - 3+: `4.750 + 3 ek kalem = 12.500 TL`;
 * - taban tutarı yok: `Perde fiyatı girilmedi · Ek kalemler 400 TL`.
 */
export function quickCalcText(layer: ProductLayer, pleatName: string | null = null): string {
  const { lines, total } = layerCalcLines(layer);
  const [base, ...addons] = lines;
  const counted = addons.filter((line) => line.counted);
  if (counted.length === 0) return pricingAmountLine(layer.pricing, layerQuantityUnit(layer), pleatName);
  if (base.total === null) return `Perde fiyatı girilmedi · Ek kalemler ${formatMoney(total)}`;
  const parts =
    counted.length <= 2
      ? [formatMoneyAmount(base.total), ...counted.map((line) => formatMoneyAmount(line.total as number))]
      : [formatMoneyAmount(base.total), `${counted.length} ek kalem`];
  return `${parts.join(' + ')} = ${formatMoney(total)}`;
}
