import { activeOrders } from '@shared/domain/order';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Müşteriyi ve AKTİF siparişlerini arşivler (Kalıcılık contract §6c, K5).
 * Silme değil: kayıtlar durur, `archivedAt` dolar. Müşteri ve siparişlerine
 * **aynı** damga yazılır; zaten arşivli bir siparişin damgası değişmez
 * (o, müşteriden önce kendi başına arşivlenmişti). İki store'a dokunan bu
 * eylem tek yerde durur — ekran iki store'u ayrı ayrı çağırmaz.
 *
 * Müşteri yoksa `false`. `now` test edilebilirlik için parametreli.
 */
export function archiveCustomer(customerId: string, now: Date = new Date()): boolean {
  const at = now.toISOString();
  const { orders, archiveOrders } = useMeasurementStore.getState();
  const orderIds = activeOrders(orders.filter((order) => order.customerId === customerId)).map((order) => order.id);

  // Önce müşteri: yok/geçersiz müşteri için siparişlere dokunulmaz.
  if (!useCustomerStore.getState().archiveCustomerRecord(customerId, at)) return false;
  archiveOrders(orderIds, at);
  return true;
}
