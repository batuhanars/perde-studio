/**
 * Ayarlar sekmeleri (Web D10a/D10b): tabletteki `SETTINGS_TABS` sırası ve kimlikleri, tek dizi. Hesap sekmesi yok
 * (panelde `/account`). Varsayılan sekme tabletteki gibi ilki (`pleat`).
 */
export const SETTINGS_TABS = [
  { id: 'pleat', labelKey: 'settings.tabs.pleat' },
  { id: 'variants', labelKey: 'settings.tabs.variants' },
  { id: 'allowance', labelKey: 'settings.tabs.allowance' },
  { id: 'contract', labelKey: 'settings.tabs.contract' },
  { id: 'notifications', labelKey: 'settings.tabs.notifications' },
] as const

export type SettingsTabId = (typeof SETTINGS_TABS)[number]['id']

export const DEFAULT_SETTINGS_TAB: SettingsTabId = SETTINGS_TABS[0].id

/** Sorgu parametresinden (`?tab=`) sekme; bilinmeyen, boş ya da dizi değer varsayılana düşer. */
export function resolveSettingsTab(param: unknown): SettingsTabId {
  const value = Array.isArray(param) ? param[0] : param
  return SETTINGS_TABS.find((tab) => tab.id === value)?.id ?? DEFAULT_SETTINGS_TAB
}
