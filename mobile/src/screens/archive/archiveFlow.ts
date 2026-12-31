import { archiveOrderMessage } from '@shared/domain/recordActions';
import { ORDER_MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { AppAlert } from '../../store/alertStore';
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
