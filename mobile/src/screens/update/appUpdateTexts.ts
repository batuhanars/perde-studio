import type { AppUpdatePhase } from '../../store/appUpdateStore';

/**
 * Güncelleme bandının saf metin ve düğme seçimi (Senkron K5-3, contract §3 tablosu). React ve Play bilmez.
 */
export interface AppUpdateBannerContent {
  text: string;
  /** Düğme: `update` = "Güncelle", `restart` = "Yeniden Başlat", `null` = düğme yok. */
  action: 'update' | 'restart' | null;
}

export const APP_UPDATE_BUTTON_LABEL = { update: 'Güncelle', restart: 'Yeniden Başlat' } as const;

/**
 * İndirme ve kurulum durumları (downloading, ready) her zaman kendi metnini yazar; `updateRequired` yalnız
 * Play'in henüz bir şey indirmediği iki durumu (available, idle) değiştirir. Bant yoksa `null`.
 */
export function appUpdateBannerText(phase: AppUpdatePhase, progress: number | null, updateRequired: boolean): AppUpdateBannerContent | null {
  if (phase === 'downloading') {
    return { text: progress === null ? 'Yeni sürüm indiriliyor…' : `Yeni sürüm indiriliyor… %${progress}`, action: null };
  }
  if (phase === 'ready') {
    return { text: 'Yeni sürüm hazır. Uygulama yeniden başlayınca kurulacak.', action: 'restart' };
  }
  if (phase === 'available') {
    return updateRequired
      ? { text: 'Verilerin gönderilebilmesi için uygulamayı güncelleyin.', action: 'update' }
      : { text: 'Yeni sürüm yayınlandı.', action: 'update' };
  }
  return updateRequired
    ? { text: 'Verilerin gönderilebilmesi için uygulamanın güncellenmesi gerekiyor. Güncelleme hazırlanıyor.', action: null }
    : null;
}
