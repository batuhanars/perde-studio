import { activeOrders } from '@shared/domain/order';
import { archiveCustomerMessage, archiveOrderMessage } from '@shared/domain/recordActions';
import { MESSAGES, ORDER_MESSAGES } from '../../lib/messages';
import { withCustomerMessage, withOrderMessage } from '../../store/actionMessages';
import { AppAlert } from '../../store/alertStore';
import { archiveCustomer } from '../../store/archiveCustomer';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';

/** İş arşivleme isteği: onaydan sonra arşivler; `onArchived` arşivlenince çağrılır (açık iş sayfası kapanır). */
export function requestArchiveOrder(orderId: string, onArchived?: () => void): void {
  const { orders, archiveOrders } = useMeasurementStore.getState();
  const order = orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return;
  AppAlert.alert('İş arşivlensin mi?', archiveOrderMessage(order.number), [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'Arşivle',
      onPress: () => {
        withOrderMessage(orderId, ORDER_MESSAGES.orderArchived, () => archiveOrders([orderId], new Date().toISOString()));
        onArchived?.();
      },
    },
  ]);
}

/** Müşteri arşivleme isteği: aktif işleri de arşivlenir. "Geri alınamaz" yazılmaz, arşivden çıkarılabilir. */
export function requestArchiveCustomer(customerId: string, onArchived?: () => void): void {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return;
  const own = useMeasurementStore.getState().orders.filter((order) => order.customerId === customerId);
  AppAlert.alert('Müşteri arşivlensin mi?', archiveCustomerMessage(customer.name, activeOrders(own).length), [
    { text: 'Vazgeç', style: 'cancel' },
    {
      text: 'Arşivle',
      onPress: () => {
        withCustomerMessage(MESSAGES.customerArchived, () => archiveCustomer(customerId));
        onArchived?.();
      },
    },
  ]);
}
