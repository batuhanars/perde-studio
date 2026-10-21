import { normalizeOptionalText, toTurkishUpperCase } from './text';

describe('normalizeOptionalText', () => {
  it('kenar boşluklarını kırpar', () => {
    expect(normalizeOptionalText('  Ahmet ')).toBe('Ahmet');
  });

  it('boş girdide null döner', () => {
    expect(normalizeOptionalText('')).toBeNull();
  });

  it('yalnız boşluktan oluşan girdide null döner', () => {
    expect(normalizeOptionalText('   ')).toBeNull();
  });
});

describe('toTurkishUpperCase', () => {
  it('küçük i, Türkçe kuralıyla noktalı büyük İ olur', () => {
    expect(toTurkishUpperCase('Siparişler')).toBe('SİPARİŞLER');
  });

  it('küçük ı, noktasız büyük I olur', () => {
    expect(toTurkishUpperCase('ısı')).toBe('ISI');
  });

  it('diğer Türkçe aksanlı harfleri de büyütür', () => {
    expect(toTurkishUpperCase('güç şöyle')).toBe('GÜÇ ŞÖYLE');
  });
});
