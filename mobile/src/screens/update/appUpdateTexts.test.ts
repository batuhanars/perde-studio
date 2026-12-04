import { appUpdateBannerText } from './appUpdateTexts';

describe('appUpdateBannerText (K5 §3 tablosu)', () => {
  it('available', () => {
    expect(appUpdateBannerText('available', null, false)).toEqual({ text: 'Yeni sürüm yayınlandı.', action: 'update' });
  });
  it('downloading: yüzdeli ve yüzdesiz', () => {
    expect(appUpdateBannerText('downloading', 42, false)).toEqual({ text: 'Yeni sürüm indiriliyor… %42', action: null });
    expect(appUpdateBannerText('downloading', null, false)).toEqual({ text: 'Yeni sürüm indiriliyor…', action: null });
  });
  it('ready', () => {
    expect(appUpdateBannerText('ready', 100, false)).toEqual({
      text: 'Yeni sürüm hazır. Uygulama yeniden başlayınca kurulacak.',
      action: 'restart',
    });
  });
  it('update_required ve available', () => {
    expect(appUpdateBannerText('available', null, true)).toEqual({
      text: 'Verilerin gönderilebilmesi için uygulamayı güncelleyin.',
      action: 'update',
    });
  });
  it('update_required ve Play güncelleme sunmuyor (idle)', () => {
    expect(appUpdateBannerText('idle', null, true)).toEqual({
      text: 'Verilerin gönderilebilmesi için uygulamanın güncellenmesi gerekiyor. Güncelleme hazırlanıyor.',
      action: null,
    });
  });
  it('bant yok: idle ve gerek yok', () => {
    expect(appUpdateBannerText('idle', null, false)).toBeNull();
  });
  it('update_required iken indirme ve hazır durumları kendi metnini yazar', () => {
    expect(appUpdateBannerText('downloading', 10, true)?.text).toBe('Yeni sürüm indiriliyor… %10');
    expect(appUpdateBannerText('ready', 100, true)?.action).toBe('restart');
  });
});
