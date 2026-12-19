import {
  activeVariantsOf,
  catalogCategoryInfo,
  categoryForProduct,
  fabricUnitLabel,
  pleatTypesNewestFirst,
  type CatalogCategory,
  type Fabric,
  type PleatType,
  type ProductVariant,
} from './catalog';
import { formatMoney } from './pricing';
import { secondStepOf, type PricingStep } from './pricingSteps';
import type { FabricUnit, ProductLayer, ProductType } from './types';

/**
 * "Kumaş ve Fiyat" penceresinin arayüz kuralları (Web D4a2: tablet `PricingModal.tsx`ten taşındı). Tablet ve panel aynı
 * başlıkları, süzmeyi ve çipleri kullanır.
 */

/** Katalog adımı başlığı: tül/fon/güneşlik "Kumaş Kataloğu", mekanik "Mekanik Kataloğu", rustik "Rustik" (K3). Katalog her zaman 1. adım (AO2). */
export function catalogSectionTitle(type: ProductType, category: CatalogCategory): string {
  if (type === 'rustik') return '1 · Rustik';
  return category === 'mechanical' ? '1 · Mekanik Kataloğu' : '1 · Kumaş Kataloğu';
}

/** Adım başlıkları (AO2): tül/fon/güneşlik "2 · Pile" (güneşlikte isteğe bağlı), jaluzi "2 · Tür". */
export function pricingStepTitles(layer: ProductLayer): Record<PricingStep, string> {
  return {
    catalog: catalogSectionTitle(layer.type, categoryForProduct(layer.type)),
    variant: '2 · Tür',
    pleat: layer.type === 'guneslik' ? '2 · Pile (isteğe bağlı)' : '2 · Pile',
  };
}

/** Kaydın fiyatı birimiyle: "670 TL / mt"; fiyat girilmemişse yalnız birim ("mt", "m²", "adet"). */
export function fabricPriceUnitText(fabric: Pick<Fabric, 'unit' | 'unitPrice'>): string {
  const unitText = fabricUnitLabel(fabric.unit);
  return fabric.unitPrice === null ? unitText : `${formatMoney(fabric.unitPrice)} / ${unitText}`;
}

/**
 * Katalog adımının kapsamı: seçici ürünün katalog grubuna VE birim kuralına göre süzülür (K3). Rustikte yalnız mt kayıtları (I2;
 * `adet` alanı ve eski kayıtlar durur); diğer ürünlerde birim süzmesi yok (Revize R2).
 */
export function pricingCatalogScope(layer: Pick<ProductLayer, 'type'>): { category: CatalogCategory; fabricUnits: readonly FabricUnit[] | undefined; newLabel: string } {
  const category = categoryForProduct(layer.type);
  return {
    category,
    fabricUnits: layer.type === 'rustik' ? ['mt'] : undefined,
    newLabel: layer.type === 'rustik' ? 'Yeni Rustik' : catalogCategoryInfo(category).newLabel,
  };
}

/** Aktif pileler, en yeni ilk (D-a). */
export function activePleatChoices(pleatTypes: readonly PleatType[]): PleatType[] {
  return pleatTypesNewestFirst(pleatTypes.filter((pleat) => pleat.archivedAt === null));
}

/**
 * Tür çipleri (Revize V2): yalnız tür adımı olan üründe. Seçili tür arşivli olsa da çip olarak görünür (kaldırmak için),
 * aktif türlerin başında.
 */
export function pricingVariantChips(layer: ProductLayer, variants: readonly ProductVariant[]): ProductVariant[] {
  if (secondStepOf(layer) !== 'variant') return [];
  const active = activeVariantsOf(variants, layer.type);
  const selected = variants.find((candidate) => candidate.id === layer.pricing.variantId) ?? null;
  return selected !== null && !active.some((variant) => variant.id === selected.id) ? [selected, ...active] : [...active];
}
