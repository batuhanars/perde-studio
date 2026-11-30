import { canSubmitPasswordChange, passwordChangeErrorText, passwordMismatchError } from './passwordChange';

describe('passwordChange', () => {
  it('iki alan da doluysa gönderilebilir', () => {
    expect(canSubmitPasswordChange('', '')).toBe(false);
    expect(canSubmitPasswordChange('abc', '')).toBe(false);
    expect(canSubmitPasswordChange('abc', 'abc')).toBe(true);
  });

  it('eşit değilse uyarı, eşitse yok', () => {
    expect(passwordMismatchError('abc', 'abd')).toBe('Parolalar aynı değil.');
    expect(passwordMismatchError('abc', 'abc')).toBeNull();
  });

  it('hata metinleri', () => {
    expect(passwordChangeErrorText('weak_password')).toBe('Parola çok kısa ya da zayıf.');
    expect(passwordChangeErrorText('network')).toBe('İnternet bağlantısı yok.');
    expect(passwordChangeErrorText('unknown')).toBe('Parola değiştirilemedi. Tekrar deneyin.');
  });
});
