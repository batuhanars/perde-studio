import { filterNationalIdInput, isNationalIdValid, normalizeNationalId } from './nationalId';

describe('T.C. Kimlik No girişi (P2)', () => {
  it('yalnız rakam kabul edilir, en çok 11 hane', () => {
    expect(filterNationalIdInput('12a3-4 5')).toBe('12345');
    expect(filterNationalIdInput('123456789012345')).toBe('12345678901');
    expect(filterNationalIdInput('abc')).toBe('');
  });

  it('boş ya da tam 11 hane geçerli; 1-10 hane geçersiz', () => {
    expect(isNationalIdValid('')).toBe(true);
    expect(isNationalIdValid('12345678901')).toBe(true);
    expect(isNationalIdValid('1')).toBe(false);
    expect(isNationalIdValid('1234567890')).toBe(false);
  });

  it('saklanacak değer: boş null, 11 hane kendisi, kısa undefined', () => {
    expect(normalizeNationalId('')).toBeNull();
    expect(normalizeNationalId('00000000000')).toBe('00000000000');
    expect(normalizeNationalId('123')).toBeUndefined();
  });
});
