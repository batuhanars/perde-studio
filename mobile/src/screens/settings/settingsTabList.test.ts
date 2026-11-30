import { DEFAULT_SETTINGS_TAB, resolveSettingsTab, SETTINGS_TABS, visibleSettingsTabs } from './settingsTabList';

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
    const tabs = visibleSettingsTabs(false);
    expect(tabs.map((tab) => tab.id)).toEqual(['pleat', 'variants', 'allowance', 'contract', 'notifications']);
    expect(tabs[tabs.length - 1].label).toBe('Bildirimler');
  });

  it('anahtar kapalıyken Hesap sekmesi görünmez ve ?tab=account varsayılana düşer', () => {
    expect(visibleSettingsTabs(false).some((tab) => tab.id === 'account')).toBe(false);
    expect(resolveSettingsTab('account', false)).toBe('pleat');
  });

  it('anahtar açıkken Hesap sekmesi en sonda ve açılabilir', () => {
    const tabs = visibleSettingsTabs(true);
    expect(tabs[tabs.length - 1]).toEqual({ id: 'account', label: 'Hesap' });
    expect(resolveSettingsTab('account', true)).toBe('account');
  });

  it('varsayılan anahtar (test ortamında kapalı) Hesap sekmesini göstermez', () => {
    expect(visibleSettingsTabs().some((tab) => tab.id === 'account')).toBe(false);
  });

  it('sekme kimlikleri benzersiz', () => {
    expect(new Set(SETTINGS_TABS.map((tab) => tab.id)).size).toBe(SETTINGS_TABS.length);
  });
});
