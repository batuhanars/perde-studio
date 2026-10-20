import { Alert } from 'react-native';

import { canDeleteCustomer, canDeleteOrder } from '../../domain/deletion';
import { formatOrderNumber } from '../../domain/order';
import { useCustomerStore } from '../../store/customerStore';
import { deleteCustomer } from '../../store/deleteCustomer';
import { useMeasurementStore } from '../../store/measurementStore';

/** Engel metni: tek düğme `Tamam` (Teslim D-f). */
function showBlocked(reason: string): void {
  Alert.alert('Silinemez', reason, [{ text: 'Tamam' }]);
}

/**
 * Müşteri silme isteği (Teslim D-f): imza engeli varsa metin, yoksa onay
 * `Alert`'i (`Vazgeç` · `Sil`). Silme `deleteCustomer`dedir; kural orada da denetlenir.
 */
export function requestDeleteCustomer(customerId: string): void {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return;
  const orders = useMeasurementStore.getState().orders;

  const decision = canDeleteCustomer(customer, orders);
  if (!decision.ok) {
    showBlocked(decision.reason);
    return;
  }

  const orderCount = orders.filter((order) => order.customerId === customerId).length;
  const message =
    orderCount === 0
      ? 'Müşteri kalıcı olarak silinecek. Bu işlem geri alınamaz.'
      : `Müşteri ve ${orderCount} siparişi kalıcı olarak silinecek. Bu işlem geri alınamaz.`;
  Alert.alert(`${customer.name} silinsin mi?`, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: () => deleteCustomer(customerId) },
  ]);
}

/** Sipariş silme isteği (Teslim D-f): engel metni ya da onay `Alert`'i. */
export function requestDeleteOrder(orderId: string): void {
  const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return;

  const decision = canDeleteOrder(order, order.contract);
  if (!decision.ok) {
    showBlocked(decision.reason);
    return;
  }

  Alert.alert(`Sipariş ${formatOrderNumber(order.number)} silinsin mi?`, 'Bu işlem geri alınamaz.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: () => useMeasurementStore.getState().deleteOrder(orderId) },
  ]);
}
