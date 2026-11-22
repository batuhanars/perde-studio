import type { ProductVariant } from './catalog';
import { withVariantSelected } from './layerAddons';
import { isMechanicalLayer } from './product';
import { layerQuantityUnit, pricingWithSource } from './pricing';
import type { Pricing, ProductLayer, Window } from './types';

/**
 * Fiyat penceresinde "Hepsine Uygula" (Teslim Revize AV2): bir satırın katalog kaydı, birim fiyatı, birimi, türü ve
 * pile türü aynı penceredeki eş satırlara bir kerelik KOPYALANIR. Bağ yok, veri modeline alan eklenmez.
 */

/**
 * Eş satırlar: aynı penceredeki, kaynak dışındaki, kaynakla aynı `type`ı taşıyan satırlar. İstisna tül stor: bölmeler
 * kendi bölmesiyle eşleşir (`pairPart` aynı). Çiftli plisenin üst/alt bölmeleri ve tek pliseler birbirinin eşidir; sağ,
 * sol ve orta fonlar birbirinin eşidir. Kaynak yoksa boş.
 */
export function pricingPeers(win: Pick<Window, 'productLayers'>, layerId: string): ProductLayer[] {
  const source = win.productLayers.find((layer) => layer.id === layerId);
  if (source === undefined) return [];
  const partOf = (layer: ProductLayer) => (isMechanicalLayer(layer) ? layer.pairPart : null);
  return win.productLayers.filter((layer) => layer.id !== source.id && layer.type === source.type && (source.type !== 'tul_stor' || partOf(layer) === partOf(source)));
}

/** Kopyalanacak bir şey var mı: katalog kaydı seçili ya da birim fiyat dolu (düğme görünme şartı). */
export function hasPricingToCopy(layer: ProductLayer): boolean {
  return layer.pricing.fabricId !== null || layer.pricing.unitPrice !== null;
}

/** "Hepsine Uygula" düğmesi görünür mü: en az bir eş, kaynakta kopyalanacak bir şey ve sipariş kilitli değil. */
export function canApplyPricingToPeers(win: Pick<Window, 'productLayers'>, source: ProductLayer, readOnly: boolean): boolean {
  return !readOnly && hasPricingToCopy(source) && pricingPeers(win, source.id).length > 0;
}

/**
 * Kaynağın fiyat penceresi içeriğini hedefe yazar; hedefin dolu değerleri ezilir. Kopyalanan: `fabricId`, birim fiyat
 * (kaynaktaki GÜNCEL değer), birim, tür (`variantId`, yalnız tür seçicisi olan tiplerde), pile türü (yalnız tül/fon/
 * güneşlik). Kopyalanmayan: miktar ve elle/otomatik durumu (birim değişirse `pricingWithSource` kuralı: boşalır, yeniden
 * önerilir), ölçü, not, seçenekler, ek kalemler (tür farkı kalemi hariç: türü seçmekle aynı yoldan, `withVariantSelected`),
 * siparişe dahil, ürün durumu. Arşivli kayıt/tür kaynakta seçiliyse yine kopyalanır (kaynak satırın bugünkü durumu).
 */
export function pricingFromPeer(target: ProductLayer, source: ProductLayer, variants: readonly ProductVariant[]): ProductLayer {
  let pricing: Pricing;
  if (target.type === 'rustik') {
    // Rustikte birim kayıttan kopyalanır, `unit` alanı olduğu gibi (H4); miktar kuralı yok.
    const { unit: _previousUnit, ...rest } = target.pricing;
    pricing = { ...rest, fabricId: source.pricing.fabricId, unitPrice: source.pricing.unitPrice, ...(source.pricing.unit === undefined ? {} : { unit: source.pricing.unit }) };
    if (pricing.fabricId === target.pricing.fabricId && pricing.unitPrice === target.pricing.unitPrice && pricing.unit === target.pricing.unit) pricing = target.pricing;
  } else {
    pricing = pricingWithSource(target.pricing, target, { fabricId: source.pricing.fabricId, unitPrice: source.pricing.unitPrice, unit: layerQuantityUnit(source) });
  }
  if ((target.type === 'tul' || target.type === 'fon' || target.type === 'guneslik') && pricing.pleatTypeId !== source.pricing.pleatTypeId) {
    pricing = { ...pricing, pleatTypeId: source.pricing.pleatTypeId };
  }
  const priced = pricing === target.pricing ? target : ({ ...target, pricing } as ProductLayer);
  return withVariantSelected(priced, source.pricing.variantId, variants);
}
