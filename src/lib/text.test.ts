import { normalizeOptionalText } from './text';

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
