import type { Fabric, PleatType, ShopSettings } from './catalog';
import { formatMeasurement } from './measurement';
import { effectiveFonWidth, effectiveWidth } from './product';
import { isMechanicalType } from './productTypes';
import type { LayerAddon, Measurement, Pricing, ProductLayer, ProductType, QuantityUnit, Window } from './types';

/**
 * Fiyat hesabı (Fiyat contract §4b). Fiyat = miktar × birim fiyat (F1); başka
 * formül, iskonto, KDV, yuvarlama yok. Bilinmeyen girdi `null` döner, `0` ya da
 * varsayılan sayı yerine geçmez (CLAUDE.md kural 1 ve 4).
 */

/** Ürünün miktar birimi (F6): tül/fon/güneşlik metre, mekanikler ve duvar kağıdı m². Saklanmaz, türer. */
export function quantityUnit(type: ProductType): QuantityUnit {
  return isMechanicalType(type) || type === 'duvar_kagidi' ? 'm2' : 'mt';
}

/**
 * Katmanın miktar birimi (H4, Revize R): katmanda saklanan `pricing.unit`; yoksa rustikte `'mt'`, diğer
 * ürünlerde tipten türeyen varsayılan `quantityUnit`. Miktarın gösterildiği her yer (panel satırı, Kumaş ve
 * Fiyat penceresi, Sipariş Özeti, PDF) birimi buradan okur.
 */
export function layerQuantityUnit(layer: ProductLayer): QuantityUnit {
  return layer.pricing.unit ?? (layer.type === 'rustik' ? 'mt' : quantityUnit(layer.type));
}

/**
 * Satır ürünün varsayılan biriminde mi (Revize R): öneri (kumaş mt, mekanik m²) yalnız orada çalışır, başka
 * birimde miktar elle girilir. Rustik HİÇBİR ZAMAN sayılmaz: rustik kendi kuralıyla (mt öneri, adet elle) kalır.
 */
export function usesDefaultUnit(layer: ProductLayer): boolean {
  return layer.type !== 'rustik' && layerQuantityUnit(layer) === quantityUnit(layer.type);
}

/** Satırın katalog/fiyat/birim kaynağı: kayıt seçimi ya da başka satırdan kopya aynı çekirdekten geçer (Revize AV2). */
export interface PricingSource {
  fabricId: string | null;
  unitPrice: number | null;
  unit: QuantityUnit;
}

/**
 * Rustik DIŞINDA bir satıra kaynak yazar (Revize R3 mantığı): birim kayıt/kaynaktan gelir, ürünün varsayılan
 * biriminde ise `unit` alanı yoktur, farklıysa saklanır. Birim DEĞİŞİYORSA eski miktar taşınmaz (2,40 m² hiçbir zaman
 * 2,40 adet olmaz): `quantityManual = false`, miktar boşalır, yeniden hesap (öneri) yazar. Hiçbir şey değişmiyorsa
 * aynı `Pricing` döner (no-op).
 */
export function pricingWithSource(pricing: Pricing, layer: ProductLayer, next: PricingSource): Pricing {
  const defaultUnit = quantityUnit(layer.type);
  const unitChanged = layerQuantityUnit(layer) !== next.unit;
  const storedUnit = next.unit === defaultUnit ? undefined : next.unit;
  if (pricing.fabricId === next.fabricId && pricing.unitPrice === next.unitPrice && !unitChanged && pricing.unit === storedUnit) return pricing;
  const { unit: _previousUnit, ...rest } = pricing;
  const result: Pricing = { ...rest, fabricId: next.fabricId, unitPrice: next.unitPrice, ...(storedUnit === undefined ? {} : { unit: storedUnit }) };
  return unitChanged ? { ...result, quantity: null, quantityManual: false } : result;
}

/**
 * Rustik DIŞINDA bir satıra katalog kaydı seçme ya da kaldırma (Revize R3). `onApplied` yalnız kayıt gerçekten seçilince
 * çağrılır. F5: katalog fiyatı `null` ise katmandaki birim fiyat OLDUĞU GİBİ kalır (§10 S1); kayıt kalkınca da fiyat kalır.
 * Birim ve miktar kuralı `pricingWithSource`ta. Kaydı kaldırılan duvar kağıdı adede döner, zaten kayıtsız olanın birimi değişmez.
 */
export function pricingForFabric(pricing: Pricing, layer: ProductLayer, fabric: Fabric | null, onApplied: () => void): Pricing {
  if (fabric !== null) onApplied();
  return pricingWithSource(pricing, layer, {
    fabricId: fabric === null ? null : fabric.id,
    unitPrice: fabric === null ? pricing.unitPrice : (fabric.unitPrice ?? pricing.unitPrice),
    unit: fabric === null ? unitWithoutFabric(pricing, layer) : fabric.unit,
  });
}

function unitWithoutFabric(pricing: Pricing, layer: ProductLayer): QuantityUnit {
  if (layer.type !== 'duvar_kagidi') return quantityUnit(layer.type);
  return pricing.fabricId === null ? layerQuantityUnit(layer) : 'adet';
}

/**
 * Satırın katalog kopyası, seçili kayıttan farklı mı (Teslim AY1)? Kopya modeli bilerek: katalog düzenlenince satır kendiliğinden
 * değişmez, fiyat penceresi farkı bildirir. Kayıt yoksa ve rustikte `null` (rustiğin birim kuralı ayrı). Katalog fiyatı boşsa
 * fiyat farkı sayılmaz (F5: boş katalog fiyatı satır fiyatını ezmez).
 */
export function catalogDrift(layer: ProductLayer, fabric: Fabric | null): { unit: boolean; price: boolean } | null {
  if (fabric === null || layer.type === 'rustik') return null;
  const unit = layerQuantityUnit(layer) !== fabric.unit;
  const price = fabric.unitPrice !== null && fabric.unitPrice !== layer.pricing.unitPrice;
  return unit || price ? { unit, price } : null;
}

/**
 * Değeri adımın bir sonraki katına yuvarlar (Teslim Revize V1): yukarı, ör. adım 0,10 iken 1,21 ve 1,28 → 1,30,
 * 1,30 aynen kalır, 9,71 → 9,80. Adım `null` ya da sıfırdan büyük değilse değer aynen döner (kural yok).
 * Kayan nokta hatası katın üstüne taşmasın diye (1,30 / 0,10 = 13,000000000000002) bölüm sonucu tam sayıya
 * `1e-9` içinde yakınsa o tam sayı alınır; sonuç da kayan nokta gürültüsünden temizlenir (1,3000000000000003 değil 1,3).
 */
export function roundUpToStep(value: number, step: number | null): number {
  if (step === null || !(step > 0) || !Number.isFinite(value)) return value;
  const ratio = value / step;
  const nearest = Math.round(ratio);
  const count = Math.abs(ratio - nearest) < 1e-9 ? nearest : Math.ceil(ratio);
  return Number((count * step).toFixed(9));
}

/**
 * Mekanik m² için en az miktar (Revize V1): plise `minPliseM2`, stor / dikey stor / zebra / jaluzi / tül stor
 * `minMechanicalM2`. Kumaşta, rustikte ve duvar kağıdında yok. `null` = kural yok. Çift bölmelerde (çiftli
 * plise, tül stor) her bölme kendi katmanıdır, kural her birine ayrı uygulanır.
 * Katlama mekaniktir ama kurala GİRMEZ (Teslim Revize BM, sahibi kararı): perdeci böyle bir kural söylemedi.
 */
function minimumQuantity(type: ProductType, settings: ShopSettings): number | null {
  switch (type) {
    case 'plise':
      return typeof settings.minPliseM2 === 'number' ? settings.minPliseM2 : null;
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
      return typeof settings.minMechanicalM2 === 'number' ? settings.minMechanicalM2 : null;
    case 'katlama':
      return null;
    default:
      return null;
  }
}

/** Önerinin aşamaları (Revize V1): ham miktar → yuvarlanmış → en azla yükseltilmiş (son). */
export interface QuantityParts {
  raw: number;
  rounded: number;
  final: number;
}

/**
 * Önerilen miktar (F2). Santim üstünden hesaplanır, sonuç metre ya da m². Ham miktar önce yukarı yuvarlanır
 * (`quantityRoundStep`), sonra mekanikte en aza çıkarılır (`minPliseM2`, `minMechanicalM2`); ayarlar boşsa
 * ham miktar aynen döner (Revize V1: sıra yuvarlama, sonra minimum; öneridir, elle miktar değişmez).
 *
 * - tül, fon: (genişlik × pile katsayısı + pay) / 100
 * - güneşlik: pile seçiliyse (genişlik × katsayı + pay) / 100; seçili değilse
 *   (genişlik + pay) / 100 (Teslim Revize A-h: pile isteğe bağlı, eski kayıtlar değişmez)
 * - rustik: birim `mt` ise uzunluk / 100 (pile ve pay yok; pay kumaş payıdır, Teslim Revize B-d). Uzunluk
 *   ELLE girilir, boşsa öneri `null` (H3). Birim `adet` ise öneri YOK, miktar elle (H4)
 * - stor, dikey stor, zebra, tül stor, jaluzi, plise, katlama, duvar kağıdı: genişlik × yükseklik / 10000
 * - rustik dışında satırın birimi ürünün varsayılanından farklıysa (kayıt `adet`, ya da tülde m²) öneri YOK
 *   (`null`), miktar elle (Revize R): birim dönüşümü ya da kural uydurulmaz
 *
 * Genişlik (rustikte uzunluk): tül ve güneşlikte `effectiveWidth`, rustikte katmanın kendi `width`i, fonda `effectiveFonWidth` (eşinden ön değer, G3), mekanikte katmanın
 * kendi `width`i. Girdilerden biri `null` ise (genişlik, pile, pay, yükseklik)
 * sonuç `null`. Pay `0` geçerlidir. Seçili pile türü arşivli olsa da bulunur
 * (F7: arşiv, kullanan katmanı bozmaz).
 */
export function suggestedQuantity(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'productLayers'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): number | null {
  return suggestedQuantityParts(layer, win, pleatTypes, settings)?.final ?? null;
}

/** Önerinin ham, yuvarlanmış ve son değeri; öneri hesaplanamıyorsa `null`. `quantityFormula` aynı aşamalardan metni kurar. */
export function suggestedQuantityParts(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'productLayers'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): QuantityParts | null {
  const raw = rawSuggestedQuantity(layer, win, pleatTypes, settings);
  return raw === null ? null : applyQuantityRules(raw, layer.type, settings);
}

/** Dükkânın miktar kuralları ham miktara: önce yuvarlama, sonra en az. Ayar ekranındaki örnek de bunu kullanır. */
export function applyQuantityRules(raw: number, type: ProductType, settings: ShopSettings): QuantityParts {
  const rounded = roundUpToStep(raw, settings.quantityRoundStep);
  const minimum = minimumQuantity(type, settings);
  const final = minimum !== null && rounded < minimum - 1e-9 ? minimum : rounded;
  return { raw, rounded, final };
}

/** Ayarsız ham öneri (yuvarlama ve minimum öncesi); eski `suggestedQuantity` gövdesi. */
function rawSuggestedQuantity(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'productLayers'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): number | null {
  if (layer.type !== 'rustik' && !usesDefaultUnit(layer)) return null;
  switch (layer.type) {
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
    case 'plise':
    case 'katlama':
    case 'duvar_kagidi': {
      if (layer.width === null || layer.height === null) return null;
      return (layer.width * layer.height) / 10000;
    }
    case 'rustik': {
      if (layer.pricing.unit === 'adet') return null;
      const length = effectiveWidth(layer, win);
      return length === null ? null : length / 100;
    }
    case 'guneslik': {
      const width = effectiveWidth(layer, win);
      if (width === null || settings.fabricAllowanceCm === null) return null;
      // Pile seçili değilse (ya da bulunamazsa) pilesiz formül; güneşlikte pile hiç "eksik" sayılmaz.
      const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
      return (width * (pleat === undefined ? 1 : pleat.ratio) + settings.fabricAllowanceCm) / 100;
    }
    case 'tul':
    case 'fon': {
      const width = layer.type === 'tul' ? effectiveWidth(layer, win) : effectiveFonWidth(layer, win.productLayers);
      const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
      if (width === null || pleat === undefined || settings.fabricAllowanceCm === null) return null;
      return (width * pleat.ratio + settings.fabricAllowanceCm) / 100;
    }
  }
}

/** Önerilen miktarın neden `null` olduğu: ilk eksik girdi (modalın alt metni, §5e). */
export type MissingReason = 'width' | 'pleat' | 'allowance' | 'height' | 'length' | 'quantity';

/** Önerilen miktar hesaplanabiliyorsa `null`; değilse ilk eksik girdi. */
export function suggestedQuantityMissing(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'productLayers'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): MissingReason | null {
  if (suggestedQuantity(layer, win, pleatTypes, settings) !== null) return null;
  if (layer.type !== 'rustik' && !usesDefaultUnit(layer)) return 'quantity';
  switch (layer.type) {
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
    case 'plise':
    case 'katlama':
    case 'duvar_kagidi':
      return layer.width === null ? 'width' : 'height';
    case 'rustik':
      return layer.pricing.unit === 'adet' ? 'quantity' : 'length';
    case 'guneslik':
      return effectiveWidth(layer, win) === null ? 'width' : 'allowance';
    case 'tul':
    case 'fon': {
      const width: Measurement = layer.type === 'tul' ? effectiveWidth(layer, win) : effectiveFonWidth(layer, win.productLayers);
      if (width === null) return 'width';
      if (!pleatTypes.some((pleat) => pleat.id === layer.pricing.pleatTypeId)) return 'pleat';
      return 'allowance';
    }
  }
}

/**
 * Katmanın miktar girdileri aynı mı (Fiyat Düzeltme D2). Girdi: tül/güneşlik
 * `effectiveWidth`, rustik uzunluğun kendisi (`width`), fon `width`, mekanik `width` + `height`; tül/fon/güneşlik için ayrıca
 * pile türünün KİMLİĞİ. Pay ve pile katsayısı girdi değil, ayardır (F4).
 */
function sameQuantityInputs(
  before: ProductLayer,
  beforeWin: Pick<Window, 'widthSegments' | 'productLayers'>,
  after: ProductLayer,
  afterWin: Pick<Window, 'widthSegments' | 'productLayers'>
): boolean {
  // Birim değişti (Revize R): rustik dışında girdi aynı sayılmaz, miktar yeniden hesaplanır (varsayılan birimde öneri, diğerinde `null`).
  if (after.type !== 'rustik' && layerQuantityUnit(before) !== layerQuantityUnit(after)) return false;
  switch (after.type) {
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
    case 'plise':
    case 'katlama':
    case 'duvar_kagidi':
      return before.type === after.type && before.width === after.width && before.height === after.height;
    case 'rustik':
      return (
        before.type === 'rustik' &&
        effectiveWidth(before, beforeWin) === effectiveWidth(after, afterWin) &&
        before.pricing.unit === after.pricing.unit
      );
    case 'guneslik':
      return (
        before.type === 'guneslik' &&
        effectiveWidth(before, beforeWin) === effectiveWidth(after, afterWin) &&
        before.pricing.pleatTypeId === after.pricing.pleatTypeId
      );
    case 'tul':
      return (
        before.type === 'tul' &&
        effectiveWidth(before, beforeWin) === effectiveWidth(after, afterWin) &&
        before.pricing.pleatTypeId === after.pricing.pleatTypeId
      );
    case 'fon':
      return (
        before.type === 'fon' &&
        effectiveFonWidth(before, beforeWin.productLayers) === effectiveFonWidth(after, afterWin.productLayers) &&
        before.pricing.pleatTypeId === after.pricing.pleatTypeId
      );
  }
}

/**
 * Otomatik moddaki (`quantityManual = false`) katmanların miktarını önerilenle
 * yeniden yazar (F4) AMA yalnız miktar girdisi `before`a göre değişen katmanda
 * (Fiyat Düzeltme D2): ayar değişikliği geriye işlemez, pencerede başka bir
 * eylem eski katmanın miktarını sessizce yenilemez. `before`da olmayan (yeni)
 * katman her zaman hesaplanır. Elle moddaki katmana dokunmaz. Hiçbir şey
 * değişmediyse AYNI pencere nesnesi (`after`) döner (geçmişe boş adım yazılmasın).
 */
export function recomputeAutoQuantities(
  before: Window,
  after: Window,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): Window {
  let changed = false;
  const productLayers = after.productLayers.map((layer) => {
    if (layer.pricing.quantityManual) return layer;
    const previous = before.productLayers.find((candidate) => candidate.id === layer.id);
    if (previous !== undefined && sameQuantityInputs(previous, before, layer, after)) return layer;
    const quantity = suggestedQuantity(layer, after, pleatTypes, settings);
    if (quantity === layer.pricing.quantity) return layer;
    changed = true;
    return { ...layer, pricing: { ...layer.pricing, quantity } } as ProductLayer;
  });
  return changed ? { ...after, productLayers } : after;
}

/** Satır tutarı: miktar × birim fiyat; ikisinden biri `null` ise `null`. Saklanmaz (F11). */
export function lineTotal(pricing: Pick<Pricing, 'quantity' | 'unitPrice'>): number | null {
  if (pricing.quantity === null || pricing.unitPrice === null) return null;
  return pricing.quantity * pricing.unitPrice;
}

/** Ek kalemin tutarı (L6): miktar × birim fiyat, biri `null` ise `null`. */
export function addonTotal(addon: Pick<LayerAddon, 'quantity' | 'unitPrice'>): number | null {
  return lineTotal({ quantity: addon.quantity, unitPrice: addon.unitPrice });
}

/**
 * Katmanın toplam tutarı (L6): katmanın kendi satırı + ek kalemleri. Tutarı `null` olan (miktar ya da
 * birim fiyat boş) satır toplama GİRMEZ, `0` da saymaz; hiçbiri doluysa `0`. Ek kalemsiz katmanda
 * `lineTotal` ile aynıdır (`null` yerine `0`).
 */
export function layerTotal(layer: Pick<ProductLayer, 'pricing' | 'addons'>): number {
  let total = lineTotal(layer.pricing) ?? 0;
  for (const addon of layer.addons) total += addonTotal(addon) ?? 0;
  return total;
}

/**
 * Katmanın "fiyatı eksik" satır sayısı (L6): kendi satırı ve her ek kalemi için tutarı `null` olan satır başına
 * bir. Birim fiyatı boş motor (`source: 'drive'`) ve süs (`source: 'option'`) kalemi de sayılır.
 */
export function layerMissingPriceCount(layer: Pick<ProductLayer, 'pricing' | 'addons'>): number {
  return (lineTotal(layer.pricing) === null ? 1 : 0) + layer.addons.filter((addon) => addonTotal(addon) === null).length;
}

/**
 * Adet sayısı: tam sayıysa ondalıksız ("2"), değilse en çok 2 ondalık virgüllü ("2,5"). Adet bölünmez
 * ama perdeci yarım yazarsa gizlenmez (kural uydurulmaz: yuvarlama yok).
 */
export function formatCount(quantity: number): string {
  return String(Number(quantity.toFixed(2))).replace('.', ',');
}

/** Miktarın gösterimi: mt/m² için 2 ondalık, virgül; adet için `formatCount`; `null` → "—" (F2). Ör. "9,71 mt", "10,50 m²", "2 adet". */
export function formatQuantity(quantity: number | null, unit: QuantityUnit): string {
  if (quantity === null) return '—';
  if (unit === 'adet') return `${formatCount(quantity)} adet`;
  return `${quantity.toFixed(2).replace('.', ',')} ${unit === 'mt' ? 'mt' : 'm²'}`;
}

/** Grafik sütununun üstündeki kısa tutar: `950`, `5,3 B` (B = bin TL). */
export function compactAmount(amount: number): string {
  if (amount < 1000) return formatMoneyAmount(Math.round(amount));
  const tenths = Math.round(amount / 100);
  const fraction = tenths % 10;
  return `${formatMoneyAmount(Math.floor(tenths / 10))}${fraction === 0 ? '' : `,${fraction}`} B`;
}

/**
 * Para tutarının sayı kısmı (F11): binlik nokta; tam sayıysa ondalıksız
 * ("6.499"), değilse 2 ondalık virgüllü ("6.498,70"). Kuruşa yuvarlanır,
 * saklanmaz. Birim fiyat satırında "TL" ayrı yazıldığında bu kullanılır.
 */
export function formatMoneyAmount(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100);
  const sign = amount < 0 && cents > 0 ? '-' : '';
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fraction = cents % 100;
  const body = fraction === 0 ? whole : `${whole},${String(fraction).padStart(2, '0')}`;
  return `${sign}${body}`;
}

/**
 * Tutarı kuruşa yuvarlar (kayan nokta artığını atar): `formatMoneyAmount` ile aynı yön, mutlak değere; `-0` dönmez.
 */
export function roundMoney(amount: number): number {
  const cents = Math.round(Math.abs(amount) * 100);
  if (cents === 0) return 0;
  return (amount < 0 ? -cents : cents) / 100;
}

/** Para gösterimi (F11): `formatMoneyAmount` + " TL" ("6.499 TL", "6.498,70 TL"). */
export function formatMoney(amount: number): string {
  return `${formatMoneyAmount(amount)} TL`;
}

/**
 * "Son Kullanılanlar" kartının fiyat bölümü (Revize V4): fiyat ve birim İKİ satır ("500 TL" / "/ adet"), tek satırda
 * kesilmesin diye. Fiyat girilmemişse yalnız birim ("adet"), ikinci satır yok.
 */
export function recentCardPriceLines(fabric: { unit: QuantityUnit; unitPrice: number | null }): { price: string; unit: string | null } {
  const unitText = fabric.unit === 'm2' ? 'm²' : fabric.unit;
  return fabric.unitPrice === null ? { price: unitText, unit: null } : { price: formatMoney(fabric.unitPrice), unit: `/ ${unitText}` };
}

/** Türün fiyat metni (Revize V2, AG): "950 TL / mt", "950 TL / adet", "950 TL / m²"; fiyat girilmemişse "Fiyat girilmedi". */
export function variantPriceText(variant: { unit: QuantityUnit; unitPrice: number | null }): string {
  const unitText = variant.unit === 'm2' ? 'm²' : variant.unit;
  return variant.unitPrice === null ? 'Fiyat girilmedi' : `${formatMoney(variant.unitPrice)} / ${unitText}`;
}

/**
 * Tür farkının çip metni (Revize AN): ücretliyse "+500 TL/m²", ücretsizse (tutar boş ya da 0) "Ücretsiz". Tür fiyatı
 * katalog fiyatının yerine geçmez, üstüne eklenir; bu yüzden artı işaretiyle gösterilir.
 */
export function variantDiffText(variant: { unit: QuantityUnit; unitPrice: number | null }): string {
  if (variant.unitPrice === null || variant.unitPrice <= 0) return 'Ücretsiz';
  const unitText = variant.unit === 'm2' ? 'm²' : variant.unit;
  return `+${formatMoney(variant.unitPrice)}/${unitText}`;
}

/** Miktarın birimsiz gösterimi (Miktar kutusu): 2 ondalık, virgül (adette `formatCount`); `null` → "—". */
export function formatQuantityNumber(quantity: number | null, unit?: QuantityUnit): string {
  if (quantity === null) return '—';
  return unit === 'adet' ? formatCount(quantity) : quantity.toFixed(2).replace('.', ',');
}

/** Ürün satırındaki ikinci metin satırı (§5e): `3'lü · 9,71 mt × 670 = 6.505,70 TL`; eksik parça "—". */
export function pricingAmountLine(pricing: Pricing, unit: QuantityUnit, pleatName: string | null): string {
  const quantity = formatQuantity(pricing.quantity, unit);
  const price = pricing.unitPrice === null ? '—' : formatMoneyAmount(pricing.unitPrice);
  const total = lineTotal(pricing);
  const line = `${quantity} × ${price} = ${total === null ? '—' : formatMoney(total)}`;
  return pleatName === null ? line : `${pleatName} · ${line}`;
}

/** "Kumaş ve Fiyat" penceresinin alt özeti (§5e): `9,71 mt × 670 TL = 6.505,70 TL`; eksik parça "—". */
export function pricingSummaryLine(pricing: Pricing, unit: QuantityUnit): string {
  const price = pricing.unitPrice === null ? '—' : formatMoney(pricing.unitPrice);
  const total = lineTotal(pricing);
  return `${formatQuantity(pricing.quantity, unit)} × ${price} = ${total === null ? '—' : formatMoney(total)}`;
}

/** Önerilen miktar hesaplanamadığında modalın alt metni (§5e): ilk eksik girdinin adı. */
export function missingReasonText(reason: MissingReason): string {
  switch (reason) {
    case 'width':
      return 'Genişlik girilmemiş';
    case 'pleat':
      return 'Pile seçilmemiş';
    case 'allowance':
      return "Ayarlar'da pay girilmemiş";
    case 'height':
      return 'Yükseklik girilmemiş';
    case 'length':
      return 'Uzunluk girilmemiş';
    case 'quantity':
      return 'Miktar girin';
  }
}

/**
 * Hesap metninin sonucu (Revize V1): ham miktar; yuvarlama değiştirdiyse `1,21 m² → 1,30 m²`; en aza çıkarıldıysa
 * `0,58 m² → en az 1,00 m²` (ikisi birden uygulandıysa son sonuç tek okla). Kural uygulanmadıysa yalnız ham miktar.
 */
function formulaResult(parts: QuantityParts, unit: QuantityUnit): string {
  const raw = formatQuantity(parts.raw, unit);
  const final = formatQuantity(parts.final, unit);
  if (parts.final > parts.rounded + 1e-9) return `${raw} → en az ${final}`;
  return final === raw ? raw : `${raw} → ${final}`;
}

/**
 * Önerilen miktarın hesap metni (Fiyat contract §7 P3c/C1): `suggestedQuantity`
 * ile AYNI girdilerden kurulur, önerilen `null` ise `null`.
 *
 * - tül, fon: `317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt`
 * - güneşlik: `370 cm + 20 cm pay = 3,90 mt` (pilesiz, ×1 yazılmaz); pile seçiliyse tül gibi
 * - rustik: `364 cm = 3,64 mt` (pile ve pay yok)
 * - stor, dikey stor, zebra, tül stor, jaluzi, plise, katlama, duvar kağıdı: `120 × 150 cm = 1,80 m²`
 *
 * Sayılar `formatMeasurement` ile (virgüllü, gereksiz sıfır yok). Pay `0` ise
 * yine yazılır (gizlemek "pay yok" ile "pay 0" farkını siler). Pencere
 * toplamından gelen genişlik parçalanmadan tek sayı yazılır.
 */
export function quantityFormula(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'productLayers'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): string | null {
  const parts = suggestedQuantityParts(layer, win, pleatTypes, settings);
  if (parts === null) return null;
  const result = formulaResult(parts, layerQuantityUnit(layer));
  const allowance = formatMeasurement(settings.fabricAllowanceCm);
  switch (layer.type) {
    case 'stor':
    case 'dikey_stor':
    case 'zebra':
    case 'tul_stor':
    case 'jaluzi':
    case 'plise':
    case 'katlama':
    case 'duvar_kagidi':
      return `${formatMeasurement(layer.width)} × ${formatMeasurement(layer.height)} cm = ${result}`;
    case 'rustik':
      return `${formatMeasurement(effectiveWidth(layer, win))} cm = ${result}`;
    case 'guneslik': {
      const width = formatMeasurement(effectiveWidth(layer, win));
      const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
      if (pleat === undefined) return `${width} cm + ${allowance} cm pay = ${result}`;
      return `${width} cm × ${formatMeasurement(pleat.ratio)} (${pleat.name}) + ${allowance} cm pay = ${result}`;
    }
    case 'tul':
    case 'fon': {
      const width = layer.type === 'tul' ? effectiveWidth(layer, win) : effectiveFonWidth(layer, win.productLayers);
      const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
      if (pleat === undefined) return null;
      return `${formatMeasurement(width)} cm × ${formatMeasurement(pleat.ratio)} (${pleat.name}) + ${allowance} cm pay = ${result}`;
    }
  }
}

/** Kayıtlı miktar ile önerilen aynı mı: aynı hesaptan gelir, yine de doğrudan `===` yazılmaz (§7 P3c/C2). */
function sameQuantity(saved: number | null, suggested: number | null): boolean {
  if (saved === null || suggested === null) return saved === suggested;
  return Math.abs(saved - suggested) < 1e-9;
}

/**
 * Miktar kutusunun durumu (§5e, F4, P3c/C2). Beş durum:
 *
 * | durum | alt metin | "önerilen" | "Önerilene dön" |
 * |---|---|---|---|
 * | otomatik, önerilen = kayıtlı | formül | var | yok |
 * | otomatik, önerilen `null` | eksik girdinin nedeni | yok | yok |
 * | otomatik, önerilen ≠ kayıtlı | `Ayarlar değişmiş · şimdiki ayarla: <formül>` | yok | var |
 * | elle, önerilen var | `Önerilen: <formül>` | yok | var |
 * | elle, önerilen `null` | `Önerilen hesaplanamıyor · <neden>` | yok | var |
 *
 * Üçüncü satır: F4 gereği ayar değişince otomatik katman yeniden hesaplanmaz;
 * formül bugünkü ayardan kurulursa kayıtlı miktarın altında yalan söylerdi,
 * bu yüzden "şimdiki ayarla" diye ayrılır. `suggested` `suggestedQuantity`,
 * `formula` `quantityFormula` çıktısıdır.
 *
 * Altıncı durum (rustik adet H4 ve Revize R): öneri kavramı olmayan birim. Rustikte `unit: 'adet'`, diğer
 * ürünlerde birimi ürünün varsayılanından farklı olan satır (`missing === 'quantity'`): etiket yok, "Önerilene
 * dön" yok, boşken "Miktar girin".
 */
export function quantityBoxState(
  pricing: Pick<Pricing, 'quantity' | 'quantityManual' | 'unit'>,
  missing: MissingReason | null,
  suggested: number | null,
  formula: string | null
): { showSuggestedTag: boolean; hint: string | null; showReset: boolean } {
  // Adet (H4) ve ürünün varsayılanından farklı birim (Revize R, `missing === 'quantity'`): öneri kavramı yok.
  // Boşken "Miktar girin", doluyken alt metin ve "Önerilene dön" yok.
  if (pricing.unit === 'adet' || missing === 'quantity') {
    return { showSuggestedTag: false, hint: pricing.quantity === null ? missingReasonText('quantity') : null, showReset: false };
  }
  const reason = missing === null ? null : missingReasonText(missing);
  if (pricing.quantityManual) {
    return {
      showSuggestedTag: false,
      hint:
        suggested !== null && formula !== null
          ? `Önerilen: ${formula}`
          : `Önerilen hesaplanamıyor${reason === null ? '' : ` · ${reason}`}`,
      showReset: true,
    };
  }
  if (suggested === null || formula === null) {
    return { showSuggestedTag: false, hint: reason, showReset: false };
  }
  if (sameQuantity(pricing.quantity, suggested)) {
    return { showSuggestedTag: true, hint: formula, showReset: false };
  }
  return { showSuggestedTag: false, hint: `Ayarlar değişmiş · şimdiki ayarla: ${formula}`, showReset: true };
}

/** "Kumaş ve Fiyat" penceresinin başlığı (§5e): `<satır etiketi> · <oda adı> · Pencere N`. */
export function pricingModalTitle(layerLabel: string, roomName: string, windowNumber: number): string {
  return `${layerLabel} · ${roomName} · Pencere ${windowNumber}`;
}
