import { deviceText } from '../../lib/deviceLayout';
import type { PasswordResetResult, SignInError } from '../../store/authStore';

/** Giriş hatası → ekran metni (Kimlik K2, contract §7.2 ve §5.2; harfiyen). */
export function signInErrorText(error: SignInError): string {
  switch (error) {
    case 'invalid_credentials':
      return 'E-posta ya da parola hatalı.';
    case 'network':
      return 'İnternet bağlantısı yok. İlk giriş için internet gerekir.';
    case 'no_company':
      return 'Bu hesap bir firmaya bağlı değil.';
    case 'other_company':
      return deviceText('Bu tablet başka bir firmanın hesabına bağlı.', 'Bu telefon başka bir firmanın hesabına bağlı.');
    default:
      return 'Giriş yapılamadı. Tekrar deneyin.';
  }
}

export const LOCK_TEXT = 'Hesabınız aktif değil. Sistem yöneticinizle görüşün.';
export const CONFIG_ERROR_TEXT = 'Giriş ayarları eksik.';

/** Parola sıfırlama sonuç metinleri (Tablet W5b contract §4.3; harfiyen). `sent` "kullanıcı yok" için de aynı (hesap varlığı sızmaz). */
export function passwordResetResultText(result: PasswordResetResult): string {
  switch (result) {
    case 'sent':
      return 'Bu adrese kayıtlı bir hesap varsa parola sıfırlama bağlantısı gönderdik. Gelen kutunuza ve istenmeyen posta klasörüne bakın.';
    case 'rate_limited':
      return 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.';
    case 'network':
      return 'İnternet bağlantısı yok. Parola sıfırlama için internet gerekir.';
    default:
      return 'Bağlantı gönderilemedi. Tekrar deneyin.';
  }
}

/** Tekrar gönderme beklemesi (§4.3), saniye. */
export const PASSWORD_RESET_COOLDOWN_SECONDS = 60;

/** Bekleme bitimine kalan tam saniye (yukarı yuvarlanır); bitmişse 0. */
export function cooldownSecondsLeft(until: number, now: number): number {
  return Math.max(0, Math.ceil((until - now) / 1000));
}
