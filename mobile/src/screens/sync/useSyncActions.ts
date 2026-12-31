import { useRef, useState } from 'react';

import { AppAlert } from '../../store/alertStore';
import { getAppDb } from '../../persistence/startPersistence';
import { readLiveCounts } from '../../persistence/syncState';
import { useSyncStore } from '../../store/syncStore';
import { ask } from '../backup/useBackupActions';
import { INITIAL_UPLOAD_OFFLINE_TEXT, initialUploadConfirmText } from './syncTexts';

/**
 * Senkron eylemleri (Senkron K4c, contract §5): "Buluta Gönder" onayı + başlatma ve "Şimdi Gönder". Alert
 * deseni `useBackupActions` ile aynı; sayılar yerel canlı satırlardan (silinmişler sayılmaz).
 */
export async function runInitialUploadFlow(): Promise<void> {
  const counts = readLiveCounts(getAppDb());
  const confirmed = await ask('Buluta Gönder', initialUploadConfirmText(counts.customers, counts.orders), [
    { text: 'Vazgeç', value: false, style: 'cancel' },
    { text: 'Gönder', value: true },
  ]);
  if (!confirmed) return;
  const outcome = await useSyncStore.getState().startInitialUpload();
  if (outcome.kind === 'offline') AppAlert.alert(INITIAL_UPLOAD_OFFLINE_TEXT);
}

export function useSyncActions() {
  const status = useSyncStore((state) => state.status);
  const [confirming, setConfirming] = useState(false);
  const running = useRef(false);

  async function startInitialUpload() {
    if (running.current) return; // çift dokunuşla iki onay açılmaz
    running.current = true;
    setConfirming(true);
    try {
      await runInitialUploadFlow();
    } finally {
      running.current = false;
      setConfirming(false);
    }
  }

  return {
    /** Tur ya da ilk yükleme sürerken düğmeler "Gönderiliyor…" yazar. */
    syncing: status === 'syncing',
    /** Tur sürerken, onay penceresi açıkken ya da güncelleme gerekirken (K5) düğmeler pasif. */
    disabled: status === 'syncing' || status === 'update_required' || confirming,
    syncNow: () => void useSyncStore.getState().syncNow(),
    startInitialUpload,
  };
}
