import { create } from 'zustand';

import { getAppDb, reloadFromDb } from '../persistence/startPersistence';
import { readPendingSummary } from '../persistence/syncState';
import type { SyncConflict } from '@shared/sync/conflicts';
import type { TableName } from '@shared/persistence/rows';
import { AUTH_ENABLED } from '../remote/config';
import {
  acknowledgeRejection as engineAcknowledge,
  runInitialUpload,
  runTurn,
  type EngineDeps,
  type InitialUploadOutcome,
  type SyncRejection,
} from '../remote/sync/engine';
import { reportSyncError } from '../remote/reportClientError';
import { resolveSyncConflict, type ResolveOutcome } from '../remote/sync/resolveConflict';
import { createRemoteTransport } from '../remote/sync/transport';
import { useAuthStore } from './authStore';
import { useEditHoldStore } from './editHoldStore';
import { readSyncCache, syncCachePort } from './syncCache';

/**
 * Senkron store (Senkron K4b-3, contract §5.4): K4c'nin (gösterge, ilk yükleme düğmesi, "gönderilemedi" listesi)
 * okuyacağı alanlar ve eylemler. Ekran yok. Anahtar kapalıyken hiçbir eylem ağa, depoya ya da veritabanına
 * dokunmaz. Tur mantığı `remote/sync/engine.ts`te; burada yalnız tekilleştirme, durum ve bağlama.
 */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'update_required' | 'error';

interface SyncStore {
  status: SyncStatus;
  /** Son hata mesajı (`status = 'error'` iken). */
  errorMessage: string | null;
  lastSuccessAt: string | null;
  /** Bu cihaz bu firmayla ilk eşitlemeyi yaptı mı. Yoksa normal tur çalışmaz. */
  initialSyncDone: boolean;
  /** İlk eşitleme yapılmadı VE yerelde veri var: K4c düğmeyi gösterir (§6b). */
  awaitingInitialUpload: boolean;
  pendingOrderCount: number;
  pendingCustomerCount: number;
  /** Katalog ya da firma ayarı bekliyor (ayrı sayılır, sipariş sayısına girmez). */
  pendingSettings: boolean;
  oldestPendingAt: string | null;
  rejections: SyncRejection[];
  /** Cevap bekleyen silme soruları. */
  conflicts: SyncConflict[];
  /** Soruyu cevaplar (`remove`: Yine de Sil); kapanınca eşitler. */
  resolveConflict: (id: string, remove: boolean) => Promise<ResolveOutcome>;
  /** Eşitle (açılış, öne geliş, yazımdan sonra). Tur sürüyorsa bir sonraki tura katlanır. */
  syncNow: () => Promise<void>;
  /** Reddi "Tamam" der; satırın bekleme işareti kalkar. */
  acknowledgeRejection: (id: string, table?: TableName) => void;
  /** İlk yükleme düğmesi (§6b). */
  startInitialUpload: () => Promise<InitialUploadOutcome>;
  /** Bekleyen sayaçlarını veritabanından yeniden okur (gösterge görününce). */
  refreshPending: () => void;
}

/** Test için değiştirilebilir bağlama. */
export interface SyncWiring {
  deps: () => EngineDeps;
}

const defaultWiring: SyncWiring = {
  deps: () => ({
    db: getAppDb(),
    transport: createRemoteTransport(),
    cache: syncCachePort,
    reload: (changedOrderIds) => reloadFromDb({ changedOrderIds }),
    now: () => new Date().toISOString(),
    onEditHeld: (orderId, detail) => useEditHoldStore.getState().markHeldByOther(orderId, detail),
  }),
};

let wiring: SyncWiring = defaultWiring;

/** YALNIZ testler. */
export function setSyncWiringForTests(next: SyncWiring | null): void {
  wiring = next ?? defaultWiring;
}

let inFlight: Promise<void> | null = null;
let queued = false;

/** YALNIZ testler: yarım kalmış tur durumunu sıfırlar. */
export function resetSyncRunStateForTests(): void {
  inFlight = null;
  queued = false;
}

/** Anahtar açık, oturum hazır, erişim kilitli değil (§5.5). `initialSyncDone` ayrıca motorda denetlenir. */
export function isSyncEligible(): boolean {
  if (!AUTH_ENABLED) return false;
  const { phase, access } = useAuthStore.getState();
  return phase === 'ready' && access?.kind !== 'locked';
}

export const useSyncStore = create<SyncStore>((set, get) => {
  function refreshPending(): void {
    if (!AUTH_ENABLED) return;
    const summary = readPendingSummary(getAppDb());
    set({
      pendingOrderCount: summary.pendingOrderCount,
      pendingCustomerCount: summary.pendingCustomerCount,
      pendingSettings: summary.pendingSettings,
      oldestPendingAt: summary.oldestPendingAt,
    });
  }

  function syncFromCache(): void {
    const cache = readSyncCache();
    set({ lastSuccessAt: cache.lastSuccessAt, initialSyncDone: cache.initialSyncDone, rejections: cache.rejections, conflicts: cache.conflicts });
    if (cache.initialSyncDone) set({ awaitingInitialUpload: false });
  }

  function fail(message: string): void {
    set({ status: 'error', errorMessage: message });
    void reportSyncError(message);
  }

  async function runOnce(): Promise<void> {
    set({ status: 'syncing', errorMessage: null });
    let outcome;
    try {
      outcome = await runTurn(wiring.deps());
    } catch (error) {
      outcome = { kind: 'error' as const, message: error instanceof Error ? error.message : String(error) };
    }
    syncFromCache();
    refreshPending();
    if (outcome.kind === 'done') set({ status: 'idle', awaitingInitialUpload: false });
    else if (outcome.kind === 'awaiting_initial_upload') set({ status: 'idle', awaitingInitialUpload: true });
    else if (outcome.kind === 'offline') set({ status: 'offline' });
    else if (outcome.kind === 'update_required') set({ status: 'update_required' });
    else fail(outcome.message);
  }

  return {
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
    conflicts: [],

    resolveConflict: async (id, remove) => {
      const outcome = await resolveSyncConflict(id, remove);
      if (outcome !== 'done') return outcome;
      const conflicts = readSyncCache().conflicts.filter((item) => item.id !== id);
      syncCachePort.write({ conflicts });
      set({ conflicts });
      void get().syncNow();
      return outcome;
    },

    syncNow: async () => {
      if (!isSyncEligible()) return;
      if (inFlight !== null) {
        queued = true; // tur sürerken gelen tetik tek ek tura katlanır
        await inFlight;
        return;
      }
      inFlight = (async () => {
        do {
          queued = false;
          await runOnce();
        } while (queued);
      })().finally(() => {
        inFlight = null;
      });
      await inFlight;
    },

    acknowledgeRejection: (id, table) => {
      if (!AUTH_ENABLED) return;
      const remaining = engineAcknowledge({ db: getAppDb(), cache: syncCachePort }, id, table);
      set({ rejections: remaining });
      refreshPending();
      // "Tamam" imleci sıfırlar (K4c §4.2): sunucu hâline dönüş için tam çekme tur beklemeden başlasın.
      void get().syncNow();
    },

    startInitialUpload: async () => {
      if (!isSyncEligible()) return { kind: 'error', message: 'Senkron kapalı' };
      // Tur ile çakışmasın: sürüyorsa bitmesini bekle.
      if (inFlight !== null) await inFlight;
      let outcome: InitialUploadOutcome = { kind: 'done' };
      inFlight = (async () => {
        set({ status: 'syncing', errorMessage: null });
        try {
          outcome = await runInitialUpload(wiring.deps());
        } catch (error) {
          outcome = { kind: 'error', message: error instanceof Error ? error.message : String(error) };
        }
        syncFromCache();
        refreshPending();
        if (outcome.kind === 'done') set({ status: 'idle', awaitingInitialUpload: false });
        else if (outcome.kind === 'rejected') set({ status: 'idle', awaitingInitialUpload: true });
        else if (outcome.kind === 'offline') set({ status: 'offline' });
        else if (outcome.kind === 'update_required') set({ status: 'update_required', awaitingInitialUpload: true });
        else fail(outcome.message);
      })().finally(() => {
        inFlight = null;
      });
      await inFlight;
      return outcome;
    },

    refreshPending,
  };
});
