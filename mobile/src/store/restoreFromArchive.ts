import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Müşteriyi arşivden çıkarır (Arşiv Arama A-f) — `archiveCustomer`in simetriği.
 * Müşterinin damgasını taşıyan siparişler (onunla BİRLİKTE arşivlenenler) de
 * çıkar; müşteriden önce kendi başına arşivlenmiş siparişler (farklı damga)
 * arşivde kalır. Kilit ve sipariş numarası değişmez. İki store'a dokunan eylem
 * tek yerde durur. Müşteri yoksa `false`; zaten aktifse `true`, no-op.
 */
export function unarchiveCustomer(customerId: string): boolean {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return false;
  const stamp = customer.archivedAt;
  if (stamp === null) return true;

  const { orders, unarchiveOrders } = useMeasurementStore.getState();
  const orderIds = orders
    .filter((order) => order.customerId === customerId && order.archivedAt === stamp)
    .map((order) => order.id);

  useCustomerStore.getState().unarchiveCustomerRecord(customerId);
  unarchiveOrders(orderIds);
  return true;
}

/**
 * Siparişi arşivden çıkarır (A-f). Müşterisi arşivliyse müşteri de çıkar
 * (yoksa sipariş görünmez bir müşterinin altında kalırdı) ama müşterinin diğer
 * siparişlerine dokunulmaz. Sipariş yoksa `false`; zaten aktifse `true`, no-op.
 */
export function unarchiveOrder(orderId: string): boolean {
  const { orders, unarchiveOrders } = useMeasurementStore.getState();
  const order = orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return false;
  if (order.archivedAt === null) return true;

  useCustomerStore.getState().unarchiveCustomerRecord(order.customerId);
  unarchiveOrders([orderId]);
  return true;
}
