import { activePhoneTab, hidesTabBar, phoneBackTarget, PHONE_TABS } from './phoneTabs';

it('beş sekme, sırasıyla; Bildirimler sekme değil', () => {
  expect(PHONE_TABS.map((tab) => tab.label)).toEqual(['Bugün', 'İşler', 'Takvim', 'Ürünler', 'Rapor']);
});

it('açık sekme yoldan okunur; bildirimler, iş ve yeni iş sayfasında sekme yok', () => {
  expect(activePhoneTab('/today')).toBe('today');
  expect(activePhoneTab('/customers')).toBe('jobs');
  expect(activePhoneTab('/calendar')).toBe('calendar');
  expect(activePhoneTab('/supply')).toBe('supply');
  expect(activePhoneTab('/report')).toBe('report');
  for (const path of ['/notifications', '/orders/a/summary', '/jobs/new']) expect(activePhoneTab(path)).toBeNull();
});

it('Ayarlar, Katalog ve Arşiv sekme çubuğu olmadan açılır', () => {
  for (const path of ['/settings', '/settings/shop', '/catalog', '/archive']) expect(hidesTabBar(path)).toBe(true);
  for (const tab of PHONE_TABS) expect(hidesTabBar(tab.href)).toBe(false);
});

it('geri tuşu başka sekmeden Bugün’e döner; Bugün’de ve iş sayfasında karışmaz', () => {
  for (const tab of ['jobs', 'calendar', 'supply', 'report'] as const) expect(phoneBackTarget(tab)).toBe('/today');
  expect(phoneBackTarget('today')).toBeNull();
  expect(phoneBackTarget(null)).toBeNull();
});
