import { unarchiveCustomerPlan, unarchiveOrderPlan } from '@shared/domain/recordActions';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Müşteriyi arşivden çıkarır (Arşiv Arama A-f) — `archiveCustomer`in simetriği. Karar `unarchiveCustomerPlan`da
 * (shared, Web D9): müşterinin damgasını taşıyan siparişler (onunla BİRLİKTE arşivlenenler) çıkar; müşteriden önce
 * kendi başına arşivlenmiş siparişler arşivde kalır. Kilit ve sipariş numarası değişmez. Müşteri yoksa `false`;
 * zaten aktifse `true`, no-op.
 */
export function unarchiveCustomer(customerId: string): boolean {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return false;
  const { orders, unarchiveOrders } = useMeasurementStore.getState();
  const plan = unarchiveCustomerPlan(customer, orders);
  if (plan.customers.length === 0) return true;

  useCustomerStore.getState().unarchiveCustomerRecord(customerId);
  unarchiveOrders(plan.orders.map((change) => change.after.id));
  return true;
}

/**
 * Siparişi arşivden çıkarır (A-f). Karar `unarchiveOrderPlan`da (shared): müşterisi arşivliyse müşteri de çıkar ama
 * müşterinin diğer siparişlerine dokunulmaz. Sipariş yoksa `false`; zaten aktifse `true`, no-op.
 */
export function unarchiveOrder(orderId: string): boolean {
  const { orders, unarchiveOrders } = useMeasurementStore.getState();
  const order = orders.find((candidate) => candidate.id === orderId);
  if (order === undefined) return false;
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === order.customerId);
  const plan = unarchiveOrderPlan(order, customer);
  if (plan.orders.length === 0) return true;

  if (plan.customers.length > 0) useCustomerStore.getState().unarchiveCustomerRecord(order.customerId);
  unarchiveOrders([orderId]);
  return true;
}
