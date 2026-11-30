import { AUTH_ENABLED } from '../remote/config';
import type { AuthPhase } from './authStore';

/**
 * Yedekten geri yükleme açık mı (Senkron K4b-3, contract §3). Anahtar açık ve oturum varken (`ready`) KAPALI:
 * bulut senkronu varken yerel veritabanını eski bir dosyayla değiştirmek bulutla çelişir. Anahtar kapalıyken
 * bugünkü gibi açık. Saf: ekran `phase`i store'dan okuyup verir.
 */
export function canRestoreBackup(input: { authEnabled: boolean; phase: AuthPhase }): boolean {
  return !(input.authEnabled && input.phase === 'ready');
}

/** Ekranların kullandığı kısa yol: derleme anahtarını kendisi okur. */
export function canRestoreBackupFor(phase: AuthPhase): boolean {
  return canRestoreBackup({ authEnabled: AUTH_ENABLED, phase });
}
