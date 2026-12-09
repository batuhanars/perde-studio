import { Alert } from 'react-native';

import { hasAnySignature } from '@shared/domain/contract';
import type { Order } from '@shared/domain/order';
import { orderWarningText } from '@shared/domain/orderSummary';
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
 * Kilit açma (L-d): her zaman onaylı; imzalı sözleşme varsa üç düğme: Vazgeç / İmzalar Kalsın, Aç / İmzaları Sil ve Aç (S-g, Teslim Revize P3). Özet kartındaki "Siparişi Düzenlemeye
 * Aç" ile iki şeritteki "Düzenlemek için aç" aynı bu fonksiyonu çağırır.
 */
export function confirmUnlockOrder(orderId: string) {
  const unlock = () => useMeasurementStore.getState().unlockOrder(orderId);
  const unlockKeepingContract = () =>
    useMeasurementStore.getState().unlockOrder(orderId, { keepContract: true, at: new Date().toISOString() });
  const signed = hasAnySignature(useMeasurementStore.getState().orders.find((order) => order.id === orderId)?.contract);
  if (signed) {
    // İmzalı sözleşme var (S-g, P3): imzalar kalabilir (sözleşme imzalandığı haliyle durur) ya da silinip yeniden imzalatılır.
    Alert.alert(
      'Sipariş düzenlemeye açılsın mı?',
      'Bu siparişin imzalı sözleşmesi var. İmzalar kalırsa sözleşme imzalandığı haliyle durur, yaptığınız değişiklikler sözleşmeye yansımaz. Yeni içeriği imzalatmak için imzaları silin.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'İmzalar Kalsın, Aç', onPress: unlockKeepingContract },
        { text: 'İmzaları Sil ve Aç', style: 'destructive', onPress: unlock },
      ],
    );
    return;
  }
  Alert.alert('Sipariş düzenlemeye açılsın mı?', 'Kilit kalkar; ölçüler ve fiyatlar yeniden değiştirilebilir.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Düzenlemeye Aç', onPress: unlock },
  ]);
}
