import type { Fabric } from './catalog';
import { fabricLabel, fabricUnitLabel, orderItemDraftFromFabric } from './catalog';
import type { FabricUnit } from './types';
import { formatMoney } from './pricing';

/** Kalem formunun kipi (Teslim AW1): `summary` = katalogdan seçilmiş yeni kalem (kart + Miktar + Birim Fiyat), `full` = dört alan. */
export type LineItemFormMode = 'summary' | 'full';

/** Özet kipi yalnız YENİ kalemde (`initial === null`) ve katalogdan seçilmişken açılır; kayıtlı kalem her zaman dört alanlı. */
export function lineItemFormMode(initial: unknown | null, fromCatalog: boolean): LineItemFormMode {
  return initial === null && fromCatalog ? 'summary' : 'full';
}

/** Formun alan durumu (metin alanları + katalogdan seçilmiş mi). */
export interface LineItemFormState {
  name: string;
  unit: FabricUnit;
  quantityText: string;
  priceText: string;
  fromCatalog: boolean;
}

/** Katalogdan seçim: Ad/Birim/Birim Fiyat kayıttan kopyalanır, Miktar KORUNUR, özet kipine geçilir. */
export function applyCatalogPick(state: LineItemFormState, fabric: Fabric): LineItemFormState {
  const draft = orderItemDraftFromFabric(fabric);
  return { ...state, name: draft.name, unit: draft.unit, priceText: draft.priceText, fromCatalog: true };
}

/** "Elle Gir": özet kipinden çıkar; Ad/Birim/Birim Fiyat/Miktar aynen kalır. */
export function leaveCatalogSummary(state: LineItemFormState): LineItemFormState {
  return { ...state, fromCatalog: false };
}

/** Özet kartının fiyat satırı: "150 TL / mt"; katalog fiyatı yoksa yalnız birim ("mt"). */
export function catalogCardPriceText(fabric: Pick<Fabric, 'unit' | 'unitPrice'>): string {
  const unitText = fabricUnitLabel(fabric.unit);
  return fabric.unitPrice === null ? unitText : `${formatMoney(fabric.unitPrice)} / ${unitText}`;
}

/** Özet kartının başlığı: kayıt etiketi (`draft.name` ile aynı). */
export function catalogCardTitle(fabric: Pick<Fabric, 'brand' | 'model' | 'color'>): string {
  return fabricLabel(fabric);
}
