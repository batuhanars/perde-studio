import type { PleatType, ShopSettings } from './catalog';
import { effectiveWidth } from './product';
import type { Measurement, Pricing, ProductLayer, ProductType, QuantityUnit, Window } from './types';

/**
 * Fiyat hesabı (Fiyat contract §4b). Fiyat = miktar × birim fiyat (F1); başka
 * formül, iskonto, KDV, yuvarlama yok. Bilinmeyen girdi `null` döner, `0` ya da
 * varsayılan sayı yerine geçmez (CLAUDE.md kural 1 ve 4).
 */

/** Ürünün miktar birimi (F6): tül/fon/güneşlik metre, mekanikler m². Saklanmaz, türer. */
export function quantityUnit(type: ProductType): QuantityUnit {
  return type === 'stor' || type === 'jaluzi' || type === 'plise' ? 'm2' : 'mt';
}

/**
 * Önerilen miktar (F2). Santim üstünden hesaplanır, sonuç metre ya da m²;
 * ara yuvarlama yok, yuvarlama gösterimde.
 *
 * - tül, fon: (genişlik × pile katsayısı + pay) / 100
 * - güneşlik: (genişlik × 1 + pay) / 100 (pilesiz)
 * - stor, jaluzi, plise: genişlik × yükseklik / 10000
 *
 * Genişlik: tül ve güneşlikte `effectiveWidth`, fonda ve mekanikte katmanın
 * kendi `width`i. Girdilerden biri `null` ise (genişlik, pile, pay, yükseklik)
 * sonuç `null`. Pay `0` geçerlidir. Seçili pile türü arşivli olsa da bulunur
 * (F7: arşiv, kullanan katmanı bozmaz).
 */
export function suggestedQuantity(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): number | null {
  switch (layer.type) {
    case 'stor':
    case 'jaluzi':
    case 'plise': {
      if (layer.width === null || layer.height === null) return null;
      return (layer.width * layer.height) / 10000;
    }
    case 'guneslik': {
      const width = effectiveWidth(layer, win.widthSegments);
      if (width === null || settings.fabricAllowanceCm === null) return null;
      return (width + settings.fabricAllowanceCm) / 100;
    }
    case 'tul':
    case 'fon': {
      const width = layer.type === 'tul' ? effectiveWidth(layer, win.widthSegments) : layer.width;
      const pleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId);
      if (width === null || pleat === undefined || settings.fabricAllowanceCm === null) return null;
      return (width * pleat.ratio + settings.fabricAllowanceCm) / 100;
    }
  }
}

/** Önerilen miktarın neden `null` olduğu: ilk eksik girdi (modalın alt metni, §5e). */
export type MissingReason = 'width' | 'pleat' | 'allowance' | 'height';

/** Önerilen miktar hesaplanabiliyorsa `null`; değilse ilk eksik girdi. */
export function suggestedQuantityMissing(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments'>,
  pleatTypes: readonly PleatType[],
  settings: ShopSettings
): MissingReason | null {
  if (suggestedQuantity(layer, win, pleatTypes, settings) !== null) return null;
  switch (layer.type) {
    case 'stor':
    case 'jaluzi':
    case 'plise':
      return layer.width === null ? 'width' : 'height';
    case 'guneslik':
      return effectiveWidth(layer, win.widthSegments) === null ? 'width' : 'allowance';
    case 'tul':
    case 'fon': {
      const width: Measurement = layer.type === 'tul' ? effectiveWidth(layer, win.widthSegments) : layer.width;
      if (width === null) return 'width';
      if (!pleatTypes.some((pleat) => pleat.id === layer.pricing.pleatTypeId)) return 'pleat';
      return 'allowance';
    }
  }
}

/**
 * Otomatik moddaki (`quantityManual = false`) katmanların miktarını önerilenle
 * yeniden yazar (F4). Elle moddaki katmana dokunmaz. Hiçbir şey değişmediyse
 * AYNI pencere nesnesi döner (geçmişe boş adım yazılmasın).
 */
export function recomputeAutoQuantities(win: Window, pleatTypes: readonly PleatType[], settings: ShopSettings): Window {
  let changed = false;
  const productLayers = win.productLayers.map((layer) => {
    if (layer.pricing.quantityManual) return layer;
    const quantity = suggestedQuantity(layer, win, pleatTypes, settings);
    if (quantity === layer.pricing.quantity) return layer;
    changed = true;
    return { ...layer, pricing: { ...layer.pricing, quantity } } as ProductLayer;
  });
  return changed ? { ...win, productLayers } : win;
}

/** Satır tutarı: miktar × birim fiyat; ikisinden biri `null` ise `null`. Saklanmaz (F11). */
export function lineTotal(pricing: Pick<Pricing, 'quantity' | 'unitPrice'>): number | null {
  if (pricing.quantity === null || pricing.unitPrice === null) return null;
  return pricing.quantity * pricing.unitPrice;
}

/** Miktarın gösterimi: 2 ondalık, virgül; `null` → "—" (F2). Ör. "9,71 mt", "10,50 m²". */
export function formatQuantity(quantity: number | null, unit: QuantityUnit): string {
  if (quantity === null) return '—';
  return `${quantity.toFixed(2).replace('.', ',')} ${unit === 'mt' ? 'mt' : 'm²'}`;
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

/** Para gösterimi (F11): `formatMoneyAmount` + " TL" ("6.499 TL", "6.498,70 TL"). */
export function formatMoney(amount: number): string {
  return `${formatMoneyAmount(amount)} TL`;
}

/** Miktarın birimsiz gösterimi (Miktar kutusu): 2 ondalık, virgül; `null` → "—". */
export function formatQuantityNumber(quantity: number | null): string {
  return quantity === null ? '—' : quantity.toFixed(2).replace('.', ',');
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
  }
}

/**
 * Miktar kutusunun durumu (§5e, F4): otomatik modda "önerilen" etiketi (miktar
 * varsa) ve alt metin — hesaplanabiliyorsa "Pencere ölçüsünden hesaplandı…",
 * değilse eksik girdinin nedeni; elle modda etiket yok, alt metin yok ve
 * "Önerilene dön" bağlantısı.
 */
export function quantityBoxState(
  pricing: Pick<Pricing, 'quantity' | 'quantityManual'>,
  missing: MissingReason | null
): { showSuggestedTag: boolean; hint: string | null; showReset: boolean } {
  if (pricing.quantityManual) return { showSuggestedTag: false, hint: null, showReset: true };
  return {
    showSuggestedTag: pricing.quantity !== null,
    hint: missing === null ? 'Pencere ölçüsünden hesaplandı · üstüne yazabilirsin' : missingReasonText(missing),
    showReset: false,
  };
}

/** "Kumaş ve Fiyat" penceresinin başlığı (§5e): `<satır etiketi> · <oda adı> · Pencere N`. */
export function pricingModalTitle(layerLabel: string, roomName: string, windowNumber: number): string {
  return `${layerLabel} · ${roomName} · Pencere ${windowNumber}`;
}
