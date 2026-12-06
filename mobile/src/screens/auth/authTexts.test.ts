import { cooldownSecondsLeft, PASSWORD_RESET_COOLDOWN_SECONDS, passwordResetResultText, signInErrorText } from './authTexts';

describe('signInErrorText', () => {
  it('her hata türü contract metnini verir', () => {
    expect(signInErrorText('invalid_credentials')).toBe('E-posta ya da parola hatalı.');
    expect(signInErrorText('network')).toBe('İnternet bağlantısı yok. İlk giriş için internet gerekir.');
    expect(signInErrorText('no_company')).toBe('Bu hesap bir firmaya bağlı değil.');
    expect(signInErrorText('other_company')).toBe('Bu tablet başka bir firmanın hesabına bağlı.');
    expect(signInErrorText('unknown')).toBe('Giriş yapılamadı. Tekrar deneyin.');
  });
});

describe('parola sıfırlama metinleri (W5b)', () => {
  it('sent hesap varlığını sızdırmayan tek mesajdır', () => {
    expect(passwordResetResultText('sent')).toBe(
      'Bu adrese kayıtlı bir hesap varsa parola sıfırlama bağlantısı gönderdik. Gelen kutunuza ve istenmeyen posta klasörüne bakın.',
    );
  });

  it('hız sınırı ve ağ yok metinleri', () => {
    expect(passwordResetResultText('rate_limited')).toBe('Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.');
    expect(passwordResetResultText('network')).toBe('İnternet bağlantısı yok. Parola sıfırlama için internet gerekir.');
    expect(passwordResetResultText('unknown')).toBe('Bağlantı gönderilemedi. Tekrar deneyin.');
  });

  it('60 saniye bekleme: kalan saniye yukarı yuvarlanır, bitince 0', () => {
    expect(PASSWORD_RESET_COOLDOWN_SECONDS).toBe(60);
    const until = 100_000 + 60_000;
    expect(cooldownSecondsLeft(until, 100_000)).toBe(60);
    expect(cooldownSecondsLeft(until, 100_001)).toBe(60);
    expect(cooldownSecondsLeft(until, 159_000)).toBe(1);
    expect(cooldownSecondsLeft(until, 160_000)).toBe(0);
    expect(cooldownSecondsLeft(until, 999_999)).toBe(0);
  });
});
