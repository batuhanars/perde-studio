import { AppState } from 'react-native';
import { create } from 'zustand';

import { addUpdateStatusListener, checkForUpdate, completeUpdate, startUpdate } from '../../modules/in-app-update';
import { useSyncStore } from './syncStore';

/**
 * Uygulama içi güncelleme durumu (Senkron K5-3, Play esnek akış). Giriş anahtarından bağımsız: anahtar kapalı
 * sürümde de çalışır. Modül yoksa (jest, Play dışı kurulum) her çağrı "güncelleme yok" döner ve durum `idle` kalır.
 *
 *  idle        → güncelleme yok / bilinmiyor (bant yok)
 *  available   → Play yeni sürüm sunuyor: "Güncelle"
 *  downloading → kullanıcı onayladı, Play arka planda indiriyor
 *  ready       → indirildi: "Yeniden Başlat"
 *
 * Bant kapatılamaz; güncelleme sunulduğu sürece görünür.
 */
export type AppUpdatePhase = 'idle' | 'available' | 'downloading' | 'ready';

interface AppUpdateState {
  phase: AppUpdatePhase;
  /** 0-100; boyut bilinmiyorsa null. */
  progress: number | null;
  /** `force`: 30 dk aralığını beklemeden bir kez sorar (sunucu güncelleme isteyince). */
  check: (options?: { force?: boolean }) => Promise<void>;
  start: () => Promise<void>;
  restart: () => Promise<void>;
}

/** Ön plana her dönüşte Play'e gitmeyelim. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

let lastCheckAt: number | null = null;
let listener: { remove: () => void } | null = null;

/** YALNIZ testler. */
export function resetAppUpdateForTests(): void {
  lastCheckAt = null;
  listener?.remove();
  listener = null;
  useAppUpdateStore.setState({ phase: 'idle', progress: null });
}

export const useAppUpdateStore = create<AppUpdateState>((set, get) => ({
  phase: 'idle',
  progress: null,

  async check(options) {
    if (listener === null) {
      listener = addUpdateStatusListener(({ status, bytesDownloaded, totalBytes }) => {
        if (status === 'downloading') {
          set({ phase: 'downloading', progress: totalBytes > 0 ? Math.round((bytesDownloaded / totalBytes) * 100) : null });
        } else if (status === 'downloaded') {
          set({ phase: 'ready', progress: 100 });
        } else if (status === 'failed' || status === 'canceled') {
          set({ phase: 'available', progress: null });
        }
      });
    }
    // İndirme sürüyorsa ya da kurulmaya hazırsa yeniden sormaya gerek yok.
    const { phase } = get();
    if (phase === 'downloading' || phase === 'ready') return;
    const now = Date.now();
    if (options?.force !== true && lastCheckAt !== null && now - lastCheckAt < UPDATE_CHECK_INTERVAL_MS) return;
    lastCheckAt = now;

    const result = await checkForUpdate();
    if (result === null) return;
    if (result.downloaded) set({ phase: 'ready', progress: 100 });
    else if (result.available) set({ phase: 'available', progress: null });
    else set({ phase: 'idle', progress: null });
  },

  async start() {
    const opened = await startUpdate();
    // Pencere açılamadıysa (Play bilgisi bayat) bir sonraki kontrolde yeniden denenir.
    if (!opened) lastCheckAt = null;
  },

  async restart() {
    // Bekleyen yazım yok: kalıcılık her store değişiminde eşzamanlı yazar (`startPersistence` abonesi), bu yüzden
    // yeniden başlatmadan önce ayrıca boşaltılacak bir şey yoktur.
    await completeUpdate();
  },
}));

/**
 * Tetikleyiciler: açılışta, öne gelişte (en sık 30 dk'da bir) ve senkron `update_required` durumuna geçince
 * (aralık beklenmeden, geçiş başına bir kez). Dönen işlev hepsini söker.
 */
export function startAppUpdateTriggers(): () => void {
  const check = () => void useAppUpdateStore.getState().check();
  check();

  let previous = AppState.currentState;
  const appState = AppState.addEventListener('change', (next) => {
    if (previous !== 'active' && next === 'active') check();
    previous = next;
  });

  let wasRequired = useSyncStore.getState().status === 'update_required';
  if (wasRequired) void useAppUpdateStore.getState().check({ force: true });
  const unsubscribeSync = useSyncStore.subscribe((state) => {
    const required = state.status === 'update_required';
    if (required && !wasRequired) void useAppUpdateStore.getState().check({ force: true });
    wasRequired = required;
  });

  return () => {
    appState.remove();
    unsubscribeSync();
  };
}
