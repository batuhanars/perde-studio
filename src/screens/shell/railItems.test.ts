import { activeRailItem, RAIL_ITEMS } from './railItems';

describe('activeRailItem', () => {
  it('üç menü bölümünü adresten bulur', () => {
    expect(activeRailItem('/customers')).toBe('customers');
    expect(activeRailItem('/catalog')).toBe('catalog');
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

  it('sıra: Müşteriler · Kumaş Kataloğu · Ayarlar', () => {
    expect(RAIL_ITEMS.map((item) => item.label)).toEqual(['Müşteriler', 'Kumaş Kataloğu', 'Ayarlar']);
  });
});
