import { activeRailItem, railNavigationTarget, RAIL_ITEMS } from './railItems';

describe('activeRailItem', () => {
  it('menü bölümlerini adresten bulur', () => {
    expect(activeRailItem('/customers')).toBe('customers');
    expect(activeRailItem('/calendar')).toBe('calendar');
    expect(activeRailItem('/catalog')).toBe('catalog');
    expect(activeRailItem('/suppliers')).toBe('suppliers');
    expect(activeRailItem('/archive')).toBe('archive');
    expect(activeRailItem('/report')).toBe('report');
    expect(activeRailItem('/settings')).toBe('settings');
  });

  it('müşteri detayı Müşteriler altında sayılır', () => {
    expect(activeRailItem('/customers/abc-123')).toBe('customers');
  });

  it('sondaki eğik çizgiyi ve boş adresi tolere eder', () => {
    expect(activeRailItem('/catalog/')).toBe('catalog');
    expect(activeRailItem('/')).toBeNull();
    expect(activeRailItem('')).toBeNull();
  });

  it('bilinmeyen bölüm ve önek benzerliği eşleşmez', () => {
    expect(activeRailItem('/orders/1/measurement')).toBeNull();
    expect(activeRailItem('/customersX')).toBeNull();
  });

  it('sıra: Müşteriler · Takvim · Ürün Takibi · Katalog · Tedarikçiler · Arşiv · Rapor · Ayarlar', () => {
    expect(RAIL_ITEMS.map((item) => item.label)).toEqual(['Müşteriler', 'Takvim', 'Ürün Takibi', 'Katalog', 'Tedarikçiler', 'Arşiv', 'Rapor', 'Ayarlar']);
    expect(RAIL_ITEMS.map((item) => item.href)).toEqual(['/customers', '/calendar', '/supply', '/catalog', '/suppliers', '/archive', '/report', '/settings']);
  });
});

describe('railNavigationTarget', () => {
  const catalog = RAIL_ITEMS.find((item) => item.key === 'catalog')!;
  const customers = RAIL_ITEMS[0];

  it('zaten o adresteyse no-op', () => {
    expect(railNavigationTarget('/catalog', catalog)).toBeNull();
    expect(railNavigationTarget('/catalog/', catalog)).toBeNull();
  });

  it('başka menüden ya da müşteri detayından hedef adresi verir', () => {
    expect(railNavigationTarget('/customers', catalog)).toBe('/catalog');
    expect(railNavigationTarget('/customers/abc', catalog)).toBe('/catalog');
  });

  it('müşteri detayındayken Müşteriler listeye döndürür (detay "zaten orada" sayılmaz)', () => {
    expect(railNavigationTarget('/customers/abc', customers)).toBe('/customers');
  });
});
