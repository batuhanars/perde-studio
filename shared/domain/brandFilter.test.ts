import type { Brand } from './brand';
import { brandRows, filterBrandRows, type BrandRow } from './brandFilter';

function brand(name: string, extra: Partial<Brand> = {}): Brand {
  return { id: name, name, supplierName: null, phone: null, email: null, address: null, note: null, createdAt: '2026-12-01', archivedAt: null, ...extra };
}

const ROWS: BrandRow[] = [
  { brand: brand('Işık Tül', { supplierName: 'Öz Güneş Ltd', phone: '0555 123 45 67' }), count: 3 },
  { brand: brand('Zebra Ev'), count: 0 },
];
const names = (rows: BrandRow[]) => rows.map((row) => row.brand.name);

describe('filterBrandRows', () => {
  it('boş arama ve "all" her satırı sırasıyla verir', () => {
    expect(names(filterBrandRows(ROWS, '  ', 'all'))).toEqual(['Işık Tül', 'Zebra Ev']);
  });

  it('ad ve tedarikçide Türkçe karakter duyarsız arar', () => {
    expect(names(filterBrandRows(ROWS, 'ISIK', 'all'))).toEqual(['Işık Tül']);
    expect(names(filterBrandRows(ROWS, 'gunes', 'all'))).toEqual(['Işık Tül']);
  });

  it('telefonu yalnız rakamlarından bulur', () => {
    expect(names(filterBrandRows(ROWS, '5551234', 'all'))).toEqual(['Işık Tül']);
  });

  it('kaydı olan / olmayan ayrılır, aramayla birlikte çalışır', () => {
    expect(names(filterBrandRows(ROWS, '', 'used'))).toEqual(['Işık Tül']);
    expect(names(filterBrandRows(ROWS, '', 'unused'))).toEqual(['Zebra Ev']);
    expect(filterBrandRows(ROWS, 'isik', 'unused')).toEqual([]);
  });
});

describe('brandRows', () => {
  it('Türkçe sıralar ve girdiyi değiştirmez', () => {
    const input = [brand('Şal'), brand('Can'), brand('Çam')];
    expect(brandRows(input, []).map((row) => [row.brand.name, row.count])).toEqual([['Can', 0], ['Çam', 0], ['Şal', 0]]);
    expect(input[0].name).toBe('Şal');
  });
});
