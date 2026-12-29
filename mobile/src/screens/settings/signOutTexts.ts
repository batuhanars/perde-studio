import { deviceText } from '../../lib/deviceLayout';

/** Çıkış Yap metinleri (Kimlik K6, contract §1): birebir. */
export type SignOutBlock = 'initial_upload' | 'pending';

export const SIGN_OUT_INITIAL_UPLOAD_TEXT = deviceText(
  "Verileriniz henüz buluta gönderilmedi. Önce Ayarlar'dan Buluta Gönder'e basın.",
  "Verileriniz henüz buluta gönderilmedi. Önce Senkron bölümünden Buluta Gönder'e basın."
);
export const SIGN_OUT_PENDING_TEXT = 'Gönderilmemiş değişiklikler var. İnternete bağlanıp gönderin, sonra çıkış yapın.';
export const SIGN_OUT_FAILED_TEXT = 'Çıkış yapılamadı. Tekrar deneyin.';
export const SIGN_OUT_CONFIRM_TITLE = 'Çıkış yapılsın mı?';
export const SIGN_OUT_CONFIRM_BODY = deviceText(
  'Verileriniz bulutta duruyor. Tekrar giriş yaptığınızda bu tablete geri iner.',
  'Verileriniz bulutta duruyor. Tekrar giriş yaptığınızda bu telefona geri iner.'
);

export function signOutBlockText(block: SignOutBlock): string {
  return block === 'initial_upload' ? SIGN_OUT_INITIAL_UPLOAD_TEXT : SIGN_OUT_PENDING_TEXT;
}


/** Tek düğmeli uyarıların düğme metni (Android varsayılanı "OK" olmasın). */
export const SIGN_OUT_OK_BUTTON = 'Tamam';
