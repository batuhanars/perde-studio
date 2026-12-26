import { compareTurkish, normalizeOptionalText, toTurkishLowerCase, toTurkishUpperCase } from './text';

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

describe('hızlı Türkçe küçültme ve sıralama: yerel ayarlı sürümle aynı sonuç', () => {
  const words = [
    '', ' ', 'İ', 'I', 'ı', 'i', 'IĞDIR ışık', 'İpek', 'ipek', 'IPEK', 'Çelik', 'cam', 'Cam', 'çam', 'Şal', 'sal', 'Örgü',
    'orta', 'Üç', 'uç', 'Gül', 'Ğ', 'V2', 'V10', '10', '2', 'Taç – Gold', 'Tac', 'Â', 'kâr', 'kar', 'a-b', 'a b', 'ab', '%50',
  ];

  it('toTurkishLowerCase', () => {
    for (const word of words) expect(toTurkishLowerCase(word)).toBe(word.toLocaleLowerCase('tr'));
  });

  it('compareTurkish her çiftte localeCompare ile aynı yönü verir', () => {
    for (const a of words) {
      for (const b of words) expect(Math.sign(compareTurkish(a, b))).toBe(Math.sign(a.localeCompare(b, 'tr')));
    }
  });
});
