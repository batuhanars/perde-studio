import { nextNumberedName } from './numberedName';

describe('nextNumberedName', () => {
  it('boş listede "<prefix> 1" döner (Oda N)', () => {
    expect(nextNumberedName('Oda', [])).toBe('Oda 1');
  });

  it('mevcut en büyük numaranın bir fazlasını döner, dizi sırasını değil (Oda N)', () => {
    expect(nextNumberedName('Oda', ['Oda 1', 'Oda 3', 'Oda 2'])).toBe('Oda 4');
  });

  it('araya silinmiş numara varsa boşluğu doldurmaz (Oda N)', () => {
    // Oda 1, 2, 3 oluşturuldu; Oda 2 silindi. Sayıya göre türetilseydi
    // ("2 isim var" → +1) "Oda 3" üretilir, mevcut "Oda 3" ile çakışırdı.
    expect(nextNumberedName('Oda', ['Oda 1', 'Oda 3'])).toBe('Oda 4');
  });

  it('elle adlandırılmış isimler sayıma katılmaz (Oda N)', () => {
    expect(nextNumberedName('Oda', ['Oda 1', 'Salon'])).toBe('Oda 2');
  });

  it('boş listede "<prefix> 1" döner (Grup N)', () => {
    expect(nextNumberedName('Grup', [])).toBe('Grup 1');
  });

  it('mevcut en büyük numaranın bir fazlasını döner (Grup N)', () => {
    expect(nextNumberedName('Grup', ['Grup 1'])).toBe('Grup 2');
  });

  it('elle adlandırılmış grup isimleri (Grup N kalıbında olmayan) sayıma katılmaz', () => {
    expect(nextNumberedName('Grup', ['Grup 1', 'Üst Taraf'])).toBe('Grup 2');
  });

  it('başka bir öneğin adları karışmaz — "Oda 5" "Grup N" sayımını etkilemez', () => {
    expect(nextNumberedName('Grup', ['Oda 5'])).toBe('Grup 1');
  });
});
