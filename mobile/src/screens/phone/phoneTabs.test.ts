import { activePhoneTab, phoneBackTarget, PHONE_TABS } from './phoneTabs';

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

it('geri tuşu başka sekmeden Bugün’e döner; Bugün’de ve iş sayfasında karışmaz', () => {
  for (const tab of ['jobs', 'calendar', 'supply', 'report'] as const) expect(phoneBackTarget(tab)).toBe('/today');
  expect(phoneBackTarget('today')).toBeNull();
  expect(phoneBackTarget(null)).toBeNull();
});
