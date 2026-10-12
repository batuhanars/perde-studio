import { Alert } from 'react-native';

import type { Order } from '../../domain/order';
import { orderWarningText } from '../../domain/orderSummary';
import { useMeasurementStore } from '../../store/measurementStore';

/**
 * "Siparişi Kilitle" (Sipariş Kilit L-c). Eksik ölçü / fiyatı eksik satır
 * yoksa onaysız kilitler; varsa şeritteki metinle ("N ölçü eksik · …", aynı
 * `orderWarningText`) onay sorar, "Yine de Kilitle" ile kilitler.
 */
export function confirmLockOrder(order: Order) {
  const lock = () => useMeasurementStore.getState().lockOrder(order.id, new Date().toISOString());
  const warning = orderWarningText(order);
  if (warning === null) {
    lock();
    return;
  }
  Alert.alert('Sipariş eksiklerle kilitlensin mi?', warning, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Yine de Kilitle', onPress: lock },
  ]);
}

/**
 * Kilit açma (L-d): her zaman onaylı. Özet kartındaki "Siparişi Düzenlemeye
 * Aç" ile iki şeritteki "Düzenlemek için aç" aynı bu fonksiyonu çağırır.
 */
export function confirmUnlockOrder(orderId: string) {
  Alert.alert('Sipariş düzenlemeye açılsın mı?', 'Kilit kalkar; ölçüler ve fiyatlar yeniden değiştirilebilir.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Düzenlemeye Aç', onPress: () => useMeasurementStore.getState().unlockOrder(orderId) },
  ]);
}
