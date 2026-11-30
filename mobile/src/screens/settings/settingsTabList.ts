import { AUTH_ENABLED } from '../../remote/config';

/**
 * Ayarlar sekmeleri (PDF Belge B-l). Sekme listesi TEK dizi: yeni modül
 * (Personel, Sözleşme Metni ...) bir eleman eklenerek gelir. Firma bilgisi
 * sekme değil, her sekmede üstte görünen karttır.
 */
export const SETTINGS_TABS = [
  { id: 'pleat', label: 'Pile Türleri' },
  { id: 'variants', label: 'Türler' },
  { id: 'allowance', label: 'Kumaş Payı' },
  { id: 'contract', label: 'Sözleşme Metni' },
  { id: 'notifications', label: 'Bildirimler' },
  // Yalnız giriş derleme anahtarı açıkken görünür (Kimlik K2); bkz. `visibleSettingsTabs`.
  { id: 'account', label: 'Hesap' },
] as const;

export type SettingsTabId = (typeof SETTINGS_TABS)[number]['id'];

export const DEFAULT_SETTINGS_TAB: SettingsTabId = 'pleat';

/** Görünür sekmeler: `Hesap` yalnız giriş açıkken listede (Kimlik K2, contract §8). */
export function visibleSettingsTabs(authEnabled: boolean = AUTH_ENABLED) {
  return SETTINGS_TABS.filter((tab) => tab.id !== 'account' || authEnabled);
}

/**
 * Route parametresinden (`/settings?tab=allowance`) açılacak sekme. Bilinmeyen,
 * boş ya da dizi değer varsayılana düşer (`?tab=shop` dahil: firma kartı zaten
 * hep görünür, "Ayarlar'a Git" Ayarlar'ı varsayılan sekmeyle açar).
 */
export function resolveSettingsTab(param: string | string[] | undefined, authEnabled: boolean = AUTH_ENABLED): SettingsTabId {
  const value = Array.isArray(param) ? param[0] : param;
  return visibleSettingsTabs(authEnabled).find((tab) => tab.id === value)?.id ?? DEFAULT_SETTINGS_TAB;
}
