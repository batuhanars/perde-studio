import { recomputeWindowQuantities as recomputeWithCatalog, type QuantityCatalog } from '@shared/domain/quantity';
import type { Room } from '@shared/domain/types';
import { useCatalogStore } from '../catalogStore';

/**
 * Tablet bağlantısı (Web D4a1): kural `shared/domain/quantity.ts`te; burada yalnız o anki katalog
 * durumu (pile türleri ve pay) store'dan okunup verilir. Pile türleri ve pay ayarı değişince bu
 * çağrılmaz, yani mevcut katmanlar yeniden hesaplanmaz (Fiyat F4 son madde).
 */
export function recomputeWindowQuantities(before: Room[], after: Room[], windowId: string): Room[] {
  return recomputeWithCatalog(before, after, windowId, catalogForQuantities());
}

/** O anki katalog durumundan otomatik miktar girdisi (pile türleri + pay). */
export function catalogForQuantities(): QuantityCatalog {
  const { pleatTypes, settings } = useCatalogStore.getState();
  return { pleatTypes, settings };
}
