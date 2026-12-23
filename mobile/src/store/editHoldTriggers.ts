import { AppState } from 'react-native';

import { isOrderLockedOrCancelled } from '@shared/domain/order';
import { isReloadingFromDb } from '../persistence/startPersistence';
import { AUTH_ENABLED } from '../remote/config';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { useSyncStore } from './syncStore';
import { syncThenReclaim } from './syncThenReclaim';

/**
 * Düzenleme tutuşu tetikleyicileri (Web D1 §2b). Zamanlayıcı yok:
 *  - sipariş açılınca (seçili sipariş değişince) tutuş alınır;
 *  - öne gelişte açık siparişin tutuşu yeniden denenir (devralınmışsa ekran salt okunura geçer); tutuş
 *    BAŞKASINDAYSA önce eşitleme biter (`syncThenReclaim`);
 *  - bir eşitleme turu başarılı olunca, tutuşu henüz doğrulanmamış açık sipariş için yeniden denenir
 *    (yeni sipariş bulutta ilk senkronla oluşur);
 *  - sipariş tamamlanınca tutuş durumu unutulur (sunucu tutuşu kendisi siler), kilit açılınca yeniden alınır;
 *  - "Düzenlemeye Aç" ile bırakılmış siparişe KULLANICI yazınca (çekilen veri sayılmaz) ya da sipariş yeniden
 *    açılınca tutuş tekrar alınır; kendiliğinden (öne geliş) alınmaz, yalnız durumu okunur.
 * Anahtar kapalıyken hiçbir şey kurulmaz.
 */
export function startEditHoldTriggers(): () => void {
  if (!AUTH_ENABLED) return () => {};

  const claimSelected = () => {
    const orderId = useMeasurementStore.getState().selectedOrderId;
    if (orderId !== null) void useEditHoldStore.getState().claim(orderId);
  };

  claimSelected();

  const unsubscribeMeasurement = useMeasurementStore.subscribe((state, previous) => {
    const orderId = state.selectedOrderId;
    if (orderId === null) return;
    if (orderId !== previous.selectedOrderId) {
      void useEditHoldStore.getState().claim(orderId);
      return;
    }
    if (state.orders === previous.orders) return;
    const order = state.orders.find((candidate) => candidate.id === orderId);
    const before = previous.orders.find((candidate) => candidate.id === orderId);
    if (order === undefined || before === undefined || order === before) return;
    const wasLocked = isOrderLockedOrCancelled(before);
    const locked = isOrderLockedOrCancelled(order);
    if (!wasLocked && locked) useEditHoldStore.getState().forget(orderId);
    else if (wasLocked && !locked) void useEditHoldStore.getState().claim(orderId);
    else if (useEditHoldStore.getState().released[orderId] && !isReloadingFromDb()) void useEditHoldStore.getState().claim(orderId);
  });

  let previousApp = AppState.currentState;
  const appState = AppState.addEventListener('change', (next) => {
    if (previousApp !== 'active' && next === 'active') {
      const orderId = useMeasurementStore.getState().selectedOrderId;
      if (orderId !== null) {
        const hold = useEditHoldStore.getState();
        // Tutuş bizdeyken ya da sahipsizken sahada bekletme yok.
        void (hold.holders[orderId] ? syncThenReclaim(orderId) : hold.reclaim(orderId));
      }
    }
    previousApp = next;
  });

  const unsubscribeSync = useSyncStore.subscribe((state, previous) => {
    if (state.lastSuccessAt === previous.lastSuccessAt) return;
    const orderId = useMeasurementStore.getState().selectedOrderId;
    if (orderId === null) return;
    const hold = useEditHoldStore.getState();
    if (!hold.mine[orderId] && !hold.holders[orderId] && !hold.released[orderId]) void hold.claim(orderId);
  });

  return () => {
    unsubscribeMeasurement();
    appState.remove();
    unsubscribeSync();
  };
}
