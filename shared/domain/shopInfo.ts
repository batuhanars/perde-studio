import { isLogoDataUri, type ShopSettings } from './catalog';
import { normalizeOptionalText } from '../lib/text';

/**
 * Firma bilgisi yazım kuralı (Web D10a §3): tablet `catalogStore.setShopInfo` ve web paneli aynı saf fonksiyondan geçer.
 * Saf: depo/ağ yok. Zorunluluk yok (ad boş olabilir, boş = `null`); panel formu adı ayrıca zorunlu tutar.
 */

/** Firma kartı formunun girdisi. `logo`, `taxOffice`, `taxNumber` verilmezse mevcut değer kalır. */
export interface ShopInfoInput {
  name: string;
  address: string;
  phone: string;
  /** Verilmezse mevcut logo kalır; `null` kaldırır; PNG data URI değilse `null` sayılır. */
  logo?: string | null;
  taxOffice?: string;
  taxNumber?: string;
}

/**
 * Yeni ayarlar. Metinler kırpılır, boş → `null`. Hiçbir şey değişmiyorsa `null` (değişiklik yok, yazım üretme).
 * `current` değişmez; yeni nesne döner.
 */
export function applyShopInfo(current: ShopSettings, input: ShopInfoInput): ShopSettings | null {
  const shopName = normalizeOptionalText(input.name);
  const shopAddress = normalizeOptionalText(input.address);
  const shopPhone = normalizeOptionalText(input.phone);
  const shopTaxOffice = input.taxOffice === undefined ? current.shopTaxOffice : normalizeOptionalText(input.taxOffice);
  const shopTaxNumber = input.taxNumber === undefined ? current.shopTaxNumber : normalizeOptionalText(input.taxNumber);
  const shopLogo = input.logo === undefined ? current.shopLogo : isLogoDataUri(input.logo) ? input.logo : null;
  if (
    current.shopName === shopName &&
    current.shopAddress === shopAddress &&
    current.shopPhone === shopPhone &&
    current.shopLogo === shopLogo &&
    current.shopTaxOffice === shopTaxOffice &&
    current.shopTaxNumber === shopTaxNumber
  ) {
    return null;
  }
  return { ...current, shopName, shopAddress, shopPhone, shopLogo, shopTaxOffice, shopTaxNumber };
}
