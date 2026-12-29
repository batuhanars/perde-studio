import { layerCalcLines } from './layerCalc';
import { formatMoney, layerMissingPriceCount, lineTotal } from './pricing';
import { secondStepOf } from './pricingSteps';
import type { ProductLayer } from './types';

/** Telefonun ürün sayfasının saf kuralları: hangi bölüm açılır, altta hangi tutar yazar. */

/** En çok biri açık olan bölümler. */
export type ProductSectionKey = 'size' | 'pleat' | 'variant' | 'price' | 'addons' | 'options' | 'curtains' | 'other';

/** İlk açık bölüm: eksik ölçü, sonra hiç seçim yoksa yine ölçü, sonra eksik fiyat, sonra fiyatsız ek kalem. */
export function initialProductSection(row: { missing: boolean; total: number }, layer: ProductLayer): ProductSectionKey | null {
  if (row.missing) return 'size';
  if (layer.pricing.fabricId === null && row.total === 0) return 'size';
  if (lineTotal(layer.pricing) === null) return 'price';
  return layerMissingPriceCount(layer) > 0 ? 'addons' : null;
}

/** Katalogdan seçince: pile isteyen ve pilesi seçilmemiş üründe pile, diğerlerinde fiyat. */
export function productSectionAfterFabric(layer: ProductLayer): ProductSectionKey {
  return secondStepOf(layer) === 'pleat' && layer.pricing.pleatTypeId === null ? 'pleat' : 'price';
}

/** Ürünün (çiftte iki bölmenin) tutarı; toplama giren satır yoksa "?". */
export function productAmountText(layers: readonly ProductLayer[]): string {
  const calcs = layers.map(layerCalcLines);
  return calcs.some((calc) => calc.lines.some((line) => line.counted))
    ? formatMoney(calcs.reduce((sum, calc) => sum + calc.total, 0))
    : '?';
}
