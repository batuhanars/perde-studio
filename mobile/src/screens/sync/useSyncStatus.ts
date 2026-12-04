import { useEffect } from 'react';

import { useAuthStore } from '../../store/authStore';
import { useSyncStore } from '../../store/syncStore';
import { syncBar, syncPanelLine, syncRailLine, type SyncBar, type SyncLine, type SyncLineState } from './syncTexts';

function useSyncLineState(): SyncLineState {
  const state = useSyncStore();
  return {
    rejectionCount: state.rejections.length,
    awaitingInitialUpload: state.awaitingInitialUpload,
    status: state.status,
    pendingOrderCount: state.pendingOrderCount,
    pendingCustomerCount: state.pendingCustomerCount,
    pendingSettings: state.pendingSettings,
    lastSuccessAt: state.lastSuccessAt,
  };
}

/** Rail alt satırı: kısa metin (K5 §4.2). Rail, panel ve şerit aynı durumu okur. `now` her çizimde alınır. */
export function useSyncLine(): SyncLine {
  return syncRailLine(useSyncLineState(), new Date());
}

/** Senkron paneli durum satırı: uzun metin. */
export function useSyncPanelLine(): SyncLine {
  return syncPanelLine(useSyncLineState(), new Date());
}

export function useSyncBar(): SyncBar | null {
  const awaitingInitialUpload = useSyncStore((state) => state.awaitingInitialUpload);
  const rejectionCount = useSyncStore((state) => state.rejections.length);
  const oldestPendingAt = useSyncStore((state) => state.oldestPendingAt);
  const isOwner = useAuthStore((state) => state.status?.role === 'owner');
  return syncBar({ awaitingInitialUpload, rejectionCount, oldestPendingAt, isOwner }, new Date());
}

/** Ekran görününce bekleyen sayaçlarını veritabanından yeniler (K4b notu: sayaç tur başı/sonu hesaplanır). */
export function useRefreshPendingOnMount(active: boolean = true): void {
  useEffect(() => {
    if (active) useSyncStore.getState().refreshPending();
  }, [active]);
}
