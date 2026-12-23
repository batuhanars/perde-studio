import { AppState } from 'react-native';

import { createResubscribeGate, createSignalBatcher, type LiveBatch, type LiveSignal } from '@shared/sync/liveSignal';
import { AUTH_ENABLED } from '../remote/config';
import { getLiveClientId, subscribeCompanyLive } from '../remote/live';
import { useAuthStore } from './authStore';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { useNotificationStore } from './notificationStore';
import { readSyncCache } from './syncCache';
import { isSyncEligible, useSyncStore } from './syncStore';

/**
 * Canlı yenileme tetikleyicileri (Tablet Canlı B2 §2). Bağlantı yalnız: anahtar açık, oturum uygun, firma belli, ilk
 * eşitleme tamam ve uygulama ÖNDE. Zamanlayıcı ve periyodik sorgu yok; bağlanmak eşitleme başlatmaz (açılış ve öne
 * geliş turu `syncTriggers`ta). Kanal hatası kullanıcıya gösterilmez, senkron durumunu değiştirmez; bugünkü
 * tetikleyiciler yedek kalır.
 *  - `data` → `syncNow()`; `notice` → yalnız bildirim listesi;
 *  - açık siparişin `hold` sinyali → önce `syncNow()` biter, SONRA `claim` (panel işi bırakınca eski veriyle
 *    düzenlemeye başlanmasın);
 *  - kopup geri gelince bir kez tam yenileme.
 * Kendi istemcimizin sinyali yok sayılır; çekilen veri yazım sayılmadığı için döngü doğmaz.
 */
export function startLiveTriggers(): () => void {
  if (!AUTH_ENABLED) return () => {};

  let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
  let companyId: string | null = null;
  let disconnect: (() => void) | null = null;

  /** Eşitle; `claimSelected` açık siparişe bakıp tutuş gerekip gerekmediğini söyler. */
  async function refresh(pull: boolean, claimSelected: (orderId: string) => boolean): Promise<void> {
    const selected = useMeasurementStore.getState().selectedOrderId;
    const claim = selected !== null && claimSelected(selected);
    if (!pull && !claim) return;
    // Eşitleme başarısız olsa da tutuş bugünkü kurala göre denenir.
    await useSyncStore.getState().syncNow().catch(() => {});
    if (!claim || useMeasurementStore.getState().selectedOrderId !== selected) return;
    await useEditHoldStore.getState().claim(selected);
  }

  function refreshNotices(): void {
    void useNotificationStore.getState().refresh();
  }

  function connect(id: string): () => void {
    let heldAll = false;
    let heldIds = new Set<string>();

    const batcher = createSignalBatcher({
      ownClientId: getLiveClientId,
      onReceive: (signal: LiveSignal) => {
        if (signal.kind !== 'hold') return;
        if (signal.all) heldAll = true;
        for (const orderId of signal.orderIds) heldIds.add(orderId);
      },
      onFlush: (batch: LiveBatch) => {
        const all = heldAll;
        const ids = heldIds;
        heldAll = false;
        heldIds = new Set();
        if (batch.refetchNotices) refreshNotices();
        void refresh(batch.refetchData, (orderId) => all || ids.has(orderId));
      },
    });
    const unsubscribe = subscribeCompanyLive(id, {
      onSignal: batcher.push,
      onStatus: createResubscribeGate(() => {
        refreshNotices();
        void refresh(true, () => true);
      }),
    });
    return () => {
      unsubscribe();
      batcher.dispose();
    };
  }

  function wantedCompany(): string | null {
    if (!foreground || !isSyncEligible()) return null;
    const id = useAuthStore.getState().status?.companyId ?? null;
    if (id === null || !readSyncCache().initialSyncDone) return null;
    return id;
  }

  function reconcile(): void {
    const next = wantedCompany();
    if (next === companyId) return;
    disconnect?.();
    disconnect = null;
    companyId = next;
    if (next !== null) disconnect = connect(next);
  }

  const unsubscribeAuth = useAuthStore.subscribe(reconcile);
  const unsubscribeSync = useSyncStore.subscribe(reconcile);
  const appState = AppState.addEventListener('change', (next) => {
    foreground = next === 'active';
    reconcile();
  });
  reconcile();

  return () => {
    unsubscribeAuth();
    unsubscribeSync();
    appState.remove();
    disconnect?.();
    disconnect = null;
    companyId = null;
  };
}
