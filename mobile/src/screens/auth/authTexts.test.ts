import { signInErrorText } from './authTexts';

describe('signInErrorText', () => {
  it('her hata türü contract metnini verir', () => {
    expect(signInErrorText('invalid_credentials')).toBe('E-posta ya da parola hatalı.');
    expect(signInErrorText('network')).toBe('İnternet bağlantısı yok. İlk giriş için internet gerekir.');
    expect(signInErrorText('no_company')).toBe('Bu hesap bir firmaya bağlı değil.');
    expect(signInErrorText('other_company')).toBe('Bu tablet başka bir firmanın hesabına bağlı.');
    expect(signInErrorText('unknown')).toBe('Giriş yapılamadı. Tekrar deneyin.');
  });
});
