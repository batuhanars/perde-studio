import { DEFAULT_SETTINGS_TAB, resolveSettingsTab, SETTINGS_TABS } from './settingsTabList';

describe('resolveSettingsTab', () => {
  it('bilinen sekme kendisini açar', () => {
    expect(resolveSettingsTab('allowance')).toBe('allowance');
    expect(resolveSettingsTab('pleat')).toBe('pleat');
    expect(resolveSettingsTab('contract')).toBe('contract');
    expect(resolveSettingsTab('variants')).toBe('variants');
    expect(resolveSettingsTab('notifications')).toBe('notifications');
  });

  it('varsayılan Pile Türleri; eksik, boş, bilinmeyen ve shop değeri varsayılana düşer', () => {
    expect(DEFAULT_SETTINGS_TAB).toBe('pleat');
    expect(resolveSettingsTab(undefined)).toBe('pleat');
    expect(resolveSettingsTab('')).toBe('pleat');
    expect(resolveSettingsTab('shop')).toBe('pleat');
    expect(resolveSettingsTab('nope')).toBe('pleat');
  });

  it('dizi değerde ilk eleman geçerli', () => {
    expect(resolveSettingsTab(['allowance', 'pleat'])).toBe('allowance');
    expect(resolveSettingsTab([])).toBe('pleat');
  });

  it('Bildirimler sekmesi listede, sırası sonda', () => {
    expect(SETTINGS_TABS.map((tab) => tab.id)).toEqual(['pleat', 'variants', 'allowance', 'contract', 'notifications']);
    expect(SETTINGS_TABS[SETTINGS_TABS.length - 1].label).toBe('Bildirimler');
  });

  it('sekme kimlikleri benzersiz', () => {
    expect(new Set(SETTINGS_TABS.map((tab) => tab.id)).size).toBe(SETTINGS_TABS.length);
  });
});
