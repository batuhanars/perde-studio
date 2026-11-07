import { hasVariantPicker } from './catalog';
import { usesDefaultUnit } from './pricing';
import type { ProductLayer } from './types';

/**
 * Fiyat penceresinin katlanan adımları (Teslim Revize AO2). Adımlar sol sütunda, en çok biri açık.
 * 1 · Katalog her üründe; 2. adım jaluzide Tür, pileli ürünlerde Pile, diğerlerinde yok (ikisi birden olmaz).
 */
export type PricingStep = 'catalog' | 'variant' | 'pleat';

/** Pile adımı: tül, fon ve güneşlik, yalnız varsayılan birimde (Revize R3: başka birimde pile gizlenir). */
export function hasPleatStep(layer: ProductLayer): boolean {
  return (layer.type === 'tul' || layer.type === 'fon' || layer.type === 'guneslik') && usesDefaultUnit(layer);
}

/** Katalogdan sonraki ikinci adım; yoksa `null`. */
export function secondStepOf(layer: ProductLayer): 'variant' | 'pleat' | null {
  if (hasVariantPicker(layer.type)) return 'variant';
  if (hasPleatStep(layer)) return 'pleat';
  return null;
}

/** Penceredeki adımlar, sırayla. */
export function pricingStepsOf(layer: ProductLayer): PricingStep[] {
  const second = secondStepOf(layer);
  return second === null ? ['catalog'] : ['catalog', second];
}

/**
 * Pencere açılırken hangi adım açık (AO2/10): kayıt seçilmemişse Katalog; kayıt seçili, 2. adım Pile ve pile seçilmemişse
 * (güneşlikte isteğe bağlı, açtırmaz) Pile; diğer her durumda hiçbiri (`null`, hepsi katlı). Tür isteğe bağlıdır, açtırmaz.
 */
export function initialOpenStep(layer: ProductLayer): PricingStep | null {
  if (layer.pricing.fabricId === null) return 'catalog';
  if (secondStepOf(layer) === 'pleat' && layer.type !== 'guneslik' && layer.pricing.pleatTypeId === null) return 'pleat';
  return null;
}

/**
 * Bir adımda SEÇİM yapılınca açık kalacak adım (AO2/11): Katalogda kayıt seçilince 2. adım (yoksa hiçbiri);
 * 2. adımda seçenek seçilince hiçbiri. Yalnız marka/model seçmek ya da seçili çipi kaldırmak çağıran tarafta bunu çağırmaz.
 */
export function stepAfterSelect(step: PricingStep, layer: ProductLayer): PricingStep | null {
  return step === 'catalog' ? secondStepOf(layer) : null;
}
