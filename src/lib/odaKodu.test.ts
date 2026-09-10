import { gecerliOdaKodu } from './odaKodu';

describe('gecerliOdaKodu', () => {
  it('kenar boşluklarını kırpar', () => {
    expect(gecerliOdaKodu('  S1 ')).toBe('S1');
  });

  it('kısaltma noktalarını korur', () => {
    expect(gecerliOdaKodu('B.Ç.O')).toBe('B.Ç.O');
  });

  it('boş girdide null döner', () => {
    expect(gecerliOdaKodu('')).toBeNull();
  });

  it('yalnız boşluktan oluşan girdide null döner', () => {
    expect(gecerliOdaKodu('   ')).toBeNull();
  });
});
