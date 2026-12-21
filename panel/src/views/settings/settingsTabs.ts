/**
 * Ayarlar sekmeleri (Web D10a): tabletteki `SETTINGS_TABS` deseni, tek dizi. D10b diğer sekmeleri tablet sırasıyla
 * (Pile Türleri, Türler, Kumaş Payı, Sözleşme Metni) bu dizinin başına ekler. Hesap sekmesi yok (panelde `/account`).
 */
export const SETTINGS_TABS = [
  { id: 'notifications', labelKey: 'settings.tabs.notifications' },
] as const

export type SettingsTabId = (typeof SETTINGS_TABS)[number]['id']

export const DEFAULT_SETTINGS_TAB: SettingsTabId = SETTINGS_TABS[0].id

/** Sorgu parametresinden (`?tab=`) sekme; bilinmeyen, boş ya da dizi değer varsayılana düşer. */
export function resolveSettingsTab(param: unknown): SettingsTabId {
  const value = Array.isArray(param) ? param[0] : param
  return SETTINGS_TABS.find((tab) => tab.id === value)?.id ?? DEFAULT_SETTINGS_TAB
}
