import {
  SIGN_OUT_CONFIRM_BODY,
  SIGN_OUT_CONFIRM_TITLE,
  SIGN_OUT_FAILED_TEXT,
  SIGN_OUT_INITIAL_UPLOAD_TEXT,
  SIGN_OUT_OK_BUTTON,
  SIGN_OUT_PENDING_TEXT,
  signOutBlockText,
} from './signOutTexts';

describe('Çıkış Yap metinleri (K6 test 8)', () => {
  it('contract metinleri birebir', () => {
    expect(SIGN_OUT_INITIAL_UPLOAD_TEXT).toBe("Verileriniz henüz buluta gönderilmedi. Önce Ayarlar'dan Buluta Gönder'e basın.");
    expect(SIGN_OUT_PENDING_TEXT).toBe('Gönderilmemiş değişiklikler var. İnternete bağlanıp gönderin, sonra çıkış yapın.');
    expect(SIGN_OUT_CONFIRM_TITLE).toBe('Çıkış yapılsın mı?');
    expect(SIGN_OUT_CONFIRM_BODY).toBe('Verileriniz bulutta duruyor. Tekrar giriş yaptığınızda bu tablete geri iner.');
    expect(SIGN_OUT_FAILED_TEXT).toBe('Çıkış yapılamadı. Tekrar deneyin.');
    expect(SIGN_OUT_OK_BUTTON).toBe('Tamam');
  });

  it('engel türü doğru metne eşlenir', () => {
    expect(signOutBlockText('initial_upload')).toBe(SIGN_OUT_INITIAL_UPLOAD_TEXT);
    expect(signOutBlockText('pending')).toBe(SIGN_OUT_PENDING_TEXT);
  });
});
