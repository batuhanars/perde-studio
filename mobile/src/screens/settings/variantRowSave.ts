import { validateProductVariant, type ProductVariant } from '@shared/domain/catalog';
import type { PliseKind } from '@shared/domain/productOptions';
import type { FabricUnit } from '@shared/domain/types';
import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { useCatalogStore } from '../../store/catalogStore';

/**
 * Ayarlar → Türler satır kaydı (Teslim Revize AN/13): satırdaki ad / birim / tutar değişince çağrılır. Hata dönerse
 * hiçbir şey yazılmaz ve metin satırın altında görünür (ayrıştırılamayan tutar sessizce boşa düşmez).
 */
export type RowSaveResult = { ok: true } | { ok: false; error: string };

/** Serbest listeli ürünün (jaluzi) tür satırı: kendi kaydı çakışma dışı tutularak doğrulanır (ad tekrarı reddedilir), sonra güncellenir. */
export function saveFreeListVariantRow(variant: ProductVariant, name: string, priceText: string, unit: FabricUnit): RowSaveResult {
  const { productVariants, updateProductVariant } = useCatalogStore.getState();
  const result = validateProductVariant(name, priceText, variant.productType, productVariants, variant.id, unit);
  if (!result.ok) return result;
  const update = () => updateProductVariant(variant.id, name, priceText, unit);
  return withCatalogMessage('productVariants', MESSAGES.variantSaved, update) ? { ok: true } : { ok: false, error: 'Tür kaydedilemedi.' };
}

/** Plise türü satırı: satır ilk birim/tutar girişinde oluşur (upsert), sonra güncellenir. */
export function savePliseKindRow(kind: PliseKind, priceText: string, unit: FabricUnit): RowSaveResult {
  const save = () => useCatalogStore.getState().setPliseKindPrice(kind, priceText, unit);
  return withCatalogMessage('productVariants', MESSAGES.variantSaved, save);
}
