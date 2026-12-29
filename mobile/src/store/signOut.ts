import { getAppDb, reloadFromDb } from '../persistence/startPersistence';
import { hasPendingRows, wipeLocalData } from '../persistence/signOutWipe';
import { hasLiveData } from '../persistence/syncState';
import { AUTH_ENABLED } from '../remote/config';
import { useAuthStore } from './authStore';
import { clearSyncCache, readSyncCache } from './syncCache';
import { useSyncStore } from './syncStore';
import { useBackupStore } from './backupStore';
import { useCalendarStore } from './calendarStore';
import { useReportPinStore } from './reportPinStore';
import type { SignOutBlock } from '../screens/settings/signOutTexts';

/**
 * Çıkış Yap (Kimlik K6, contract §1). Bulutta kopyası olmayan veri hiçbir yolla silinmez: önce senkron turu,
 * sonra koşullar veritabanından taze okunur. Yerel silme `wipeLocalData` ile doğrudan SQL; persister
 * üzerinden geçmez, bu yüzden buluta silme (tombstone) gitmez.
 */

/** Senkron turunu en çok bu kadar bekler (ağ yoksa tur beklemeden döner). */
export const SIGN_OUT_SYNC_WAIT_MS = 10_000;

export type { SignOutBlock };

export type SignOutResult = { ok: true } | { ok: false; reason: SignOutBlock | 'failed' };

async function syncBeforeSignOut(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SIGN_OUT_SYNC_WAIT_MS);
  });
  try {
    await Promise.race([useSyncStore.getState().syncNow().catch(() => {}), timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Koşullar veritabanından taze okunur; sayaç önbelleğine güvenilmez. */
function readBlock(): SignOutBlock | null {
  // Zaman aşımıyla bırakılan tur hâlâ sürüyorsa pull'u silmeden sonra satır ekleyebilir: engel.
  if (useSyncStore.getState().status === 'syncing') return 'pending';
  const db = getAppDb();
  const cache = readSyncCache();
  if (!cache.initialSyncDone && hasLiveData(db)) return 'initial_upload';
  if (hasPendingRows(db) || cache.rejections.length > 0) return 'pending';
  return null;
}

/** Düğme: senkron turu dener, sonra engel var mı bakar. `null` = onay gösterilebilir. */
export async function checkSignOutAllowed(): Promise<SignOutBlock | null> {
  if (!AUTH_ENABLED) return 'pending';
  await syncBeforeSignOut();
  useSyncStore.getState().refreshPending();
  return readBlock();
}

/**
 * Onay sonrası. Tur yeniden denenir (diyalog açıkken veri değişmiş olabilir) ve engel yeniden denetlenir. Silme
 * ve önbellek temizliği tek işlemde; hata atarsa DB geri sarılır, oturum açık kalır. Sonrası eşzamanlı:
 * store'lar boşalır, `phase = 'signedOut'` (yeni tur başlayamaz), en son yerel oturum kapanır.
 */
export async function performSignOut(): Promise<SignOutResult> {
  if (!AUTH_ENABLED) return { ok: false, reason: 'failed' };
  await syncBeforeSignOut();
  try {
    const block = readBlock();
    if (block !== null) return { ok: false, reason: block };
    wipeLocalData(getAppDb(), clearSyncCache);
    reloadFromDb();
  } catch {
    return { ok: false, reason: 'failed' };
  }
  useBackupStore.getState().setLastBackupAt(null);
  useCalendarStore.getState().clear(); // randevular müşteri verisidir
  useSyncStore.setState({
    status: 'idle',
    errorMessage: null,
    lastSuccessAt: null,
    initialSyncDone: false,
    awaitingInitialUpload: false,
    pendingOrderCount: 0,
    pendingCustomerCount: 0,
    pendingSettings: false,
    oldestPendingAt: null,
    rejections: [],
  });
  await useAuthStore.getState().completeSignOut();
  useCalendarStore.getState().clear(); // oturum kapanana kadar gelen cevap da kalmasın
  // PIN hesabındır, tabletin değil: sonraki hesap eskisinin PIN'ine takılmasın. Silinemezse çıkış yine tamamlanır.
  await useReportPinStore
    .getState()
    .clear()
    .catch((error: unknown) => console.warn('Rapor PIN silinemedi', error));
  return { ok: true };
}
