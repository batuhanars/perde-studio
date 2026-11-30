import type { RemoteError } from '../../remote/errors';

/**
 * Parolayı Değiştir formunun saf kuralları (Kimlik K2, contract §8). Parola
 * uzunluk/karmaşıklık kuralı uygulamada UYDURULMAZ; sunucu (Supabase Auth
 * ayarı) karar verir, `weak_password` olarak döner.
 */
export const PASSWORD_MISMATCH_TEXT = 'Parolalar aynı değil.';
export const PASSWORD_CHANGED_TEXT = 'Parolanız değiştirildi.';

/** İstek atılabilir mi: iki alan da dolu. */
export function canSubmitPasswordChange(next: string, repeat: string): boolean {
  return next !== '' && repeat !== '';
}

/** Alanlar eşit değilse hata metni (istek atılmaz), eşitse `null`. */
export function passwordMismatchError(next: string, repeat: string): string | null {
  return next !== repeat ? PASSWORD_MISMATCH_TEXT : null;
}

/** Sunucu/ağ hatası → ekran metni. */
export function passwordChangeErrorText(kind: RemoteError): string {
  switch (kind) {
    case 'weak_password':
      return 'Parola çok kısa ya da zayıf.';
    case 'network':
      return 'İnternet bağlantısı yok.';
    default:
      return 'Parola değiştirilemedi. Tekrar deneyin.';
  }
}
