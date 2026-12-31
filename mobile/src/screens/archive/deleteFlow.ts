
import {
  countSignedContracts,
  customerDeleteMessage,
  orderDeleteMessage,
} from '@shared/domain/deletion';
import { formatOrderNumber } from '@shared/domain/order';
import { AppAlert } from '../../store/alertStore';
import { MESSAGES, ORDER_MESSAGES } from '../../lib/messages';
import { withCustomerMessage, withOrderMessage } from '../../store/actionMessages';
import { useCustomerStore } from '../../store/customerStore';
import { deleteCustomer } from '../../store/deleteCustomer';
import { useMeasurementStore } from '../../store/measurementStore';

/**
 * Müşteri silme isteği (Teslim D-f, S1b): onay `Alert`'i (`Vazgeç` · `Sil`), engel yok.
 * `onDeleted` silme gerçekleşince çağrılır (açık ekran listeye döner).
 */
export function requestDeleteCustomer(customerId: string, onDeleted?: () => void): void {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return;
  const orders = useMeasurementStore.getState().orders;

  const orderCount = orders.filter((order) => order.customerId === customerId).length;
  const message = customerDeleteMessage(orderCount, countSignedContracts(customerId, orders));
  AppAlert.alert(`${customer.name} silinsin mi?`, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: () => {
        if (withCustomerMessage(MESSAGES.customerDeleted, () => deleteCustomer(customerId))) onDeleted?.();
      },
    },
  ]);
}

/** Sipariş silme isteği (Teslim D-f, S1b): onay `Alert`'i; `onDeleted` silme gerçekleşince çağrılır. */
export function requestDeleteOrder(orderId: string, onDeleted?: () => void): void {
  const order = useMeasurementStore.getState().orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return;

  AppAlert.alert(`İş ${formatOrderNumber(order.number)} silinsin mi?`, orderDeleteMessage(order.contract), [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Sil', style: 'destructive', onPress: () => {
        const remove = () => useMeasurementStore.getState().deleteOrder(orderId);
        if (withOrderMessage(orderId, ORDER_MESSAGES.orderDeleted, remove)) onDeleted?.();
      },
    },
  ]);
}
