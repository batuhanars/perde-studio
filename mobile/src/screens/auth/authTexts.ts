import type { SignInError } from '../../store/authStore';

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
      return 'Bu tablet başka bir firmanın hesabına bağlı.';
    default:
      return 'Giriş yapılamadı. Tekrar deneyin.';
  }
}

export const LOCK_TEXT = 'Hesabınız aktif değil. Sistem yöneticinizle görüşün.';
export const CONFIG_ERROR_TEXT = 'Giriş ayarları eksik.';
