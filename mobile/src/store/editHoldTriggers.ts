import { AppState } from 'react-native';

import { isOrderLockedOrCancelled } from '@shared/domain/order';
import { isReloadingFromDb } from '../persistence/startPersistence';
import { AUTH_ENABLED } from '../remote/config';
import { useEditHoldStore } from './editHoldStore';
import { useMeasurementStore } from './measurementStore';
import { useSyncStore } from './syncStore';
import { syncThenPeek } from './syncThenPeek';

/**
 * Düzenleme tutuşu tetikleyicileri (Web D1 §2b). Zamanlayıcı yok:
 *  - sipariş açılınca (seçili sipariş değişince) tutuş alınır;
 *  - öne gelişte açık siparişin tutuşu bizdeyse ya da bilinmiyorsa yeniden denenir (devralınmışsa ekran salt okunura
 *    geçer); tutuş BAŞKASINDAYSA önce eşitleme biter ve durum yalnız OKUNUR (`syncThenPeek`);
 *  - bir eşitleme turu başarılı olunca, tutuşu henüz doğrulanmamış açık sipariş için yeniden denenir
 *    (yeni sipariş bulutta ilk senkronla oluşur);
 *  - sipariş tamamlanınca tutuş durumu unutulur (sunucu tutuşu kendisi siler), kilit açılınca yeniden alınır;
 *  - tutuşsuz siparişe ("Düzenlemeye Aç" ile bırakılmış ya da boşta görülmüş) KULLANICI yazınca (çekilen veri
 *    sayılmaz) ya da sipariş yeniden açılınca tutuş alınır; kendiliğinden alınmaz.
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
    // Çekilen veri tutuş aldırmaz: uzaktan kilit açıldıysa sipariş tutuşsuz kalır.
    else if (isReloadingFromDb()) {
      if (wasLocked && !locked) useEditHoldStore.getState().leaveUnheld(orderId);
    } else if ((wasLocked && !locked) || useEditHoldStore.getState().unheld[orderId]) void useEditHoldStore.getState().claim(orderId);
  });

  let previousApp = AppState.currentState;
  const appState = AppState.addEventListener('change', (next) => {
    if (previousApp !== 'active' && next === 'active') {
      const orderId = useMeasurementStore.getState().selectedOrderId;
      if (orderId !== null) {
        const hold = useEditHoldStore.getState();
        // Tutuş bizdeyken ya da bilinmiyorken sahada bekletme yok.
        if (hold.holders[orderId]) void syncThenPeek(orderId);
        else void (hold.unheld[orderId] ? hold.peek(orderId) : hold.claim(orderId));
      }
    }
    previousApp = next;
  });

  const unsubscribeSync = useSyncStore.subscribe((state, previous) => {
    if (state.lastSuccessAt === previous.lastSuccessAt) return;
    const orderId = useMeasurementStore.getState().selectedOrderId;
    if (orderId === null) return;
    const hold = useEditHoldStore.getState();
    if (!hold.mine[orderId] && !hold.holders[orderId] && !hold.unheld[orderId]) void hold.claim(orderId);
  });

  return () => {
    unsubscribeMeasurement();
    appState.remove();
    unsubscribeSync();
  };
}
