import { useEffect, useMemo } from 'react';

import { AUTH_ENABLED } from '../../remote/config';
import { useAccountReadOnly, useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { readSyncCache } from '../../store/syncCache';
import { useSyncStore } from '../../store/syncStore';
import {
  EMPTY_SETUP_RECORD,
  isSetupDecidable,
  isStartCardVisible,
  shouldOpenSetup,
  startCardState,
  type SetupData,
} from '@shared/domain/setupState';
import { useSetupStore } from './setupStore';

/** Girişsiz derlemede üye yoktur; kayıt cihazın kendisinindir. */
const LOCAL_MEMBER = 'local';

/** Kurulum ve kartın o anki kararı. Ekran yalnız bunu okur. */
export function useSetup() {
  const memberId = useAuthStore((state) => state.status?.memberId ?? null);
  const member = AUTH_ENABLED ? memberId : LOCAL_MEMBER;
  const readOnly = useAccountReadOnly();
  const syncedNow = useSyncStore((state) => state.initialSyncDone);
  const awaitingInitialUpload = useSyncStore((state) => state.awaitingInitialUpload);
  // Tur durumu değişince saklanan "ilk eşitleme yapıldı" işareti de yeniden okunur.
  useSyncStore((state) => state.status);
  const initialSyncDone = syncedNow || (AUTH_ENABLED && readSyncCache().initialSyncDone);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const allowanceCm = useCatalogStore((state) => state.settings.fabricAllowanceCm);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const jobCount = useMeasurementStore((state) => state.orders.length);
  const records = useSetupStore((state) => state.records);
  const load = useSetupStore((state) => state.load);

  useEffect(load, [load]);

  const data: SetupData = useMemo(() => ({ pleatTypes, allowanceCm, fabrics, jobCount }), [pleatTypes, allowanceCm, fabrics, jobCount]);
  const record = (member !== null && records?.[member]) || EMPTY_SETUP_RECORD;
  const ready =
    member !== null && records !== null && isSetupDecidable({ authEnabled: AUTH_ENABLED, initialSyncDone, awaitingInitialUpload });
  const card = startCardState(data);
  const cardVisible = isStartCardVisible({ ready, readOnly, record, card });

  useEffect(() => {
    if (cardVisible && !card.allDone && !record.cardSeen && member !== null) useSetupStore.getState().patch(member, { cardSeen: true });
  }, [cardVisible, card.allDone, record.cardSeen, member]);

  return {
    shouldOpen: shouldOpenSetup({ ready, readOnly, record, data }),
    card,
    cardVisible,
    dismiss: () => member !== null && useSetupStore.getState().patch(member, { dismissed: true }),
    closeCard: () => member !== null && useSetupStore.getState().patch(member, { cardClosed: true }),
  };
}
