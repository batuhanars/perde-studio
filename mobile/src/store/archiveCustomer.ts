import { archiveCustomerPlan } from '@shared/domain/recordActions';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Müşteriyi ve AKTİF siparişlerini arşivler (Kalıcılık contract §6c, K5). Karar `archiveCustomerPlan`da (shared,
 * Web D9: panel aynısını kullanır): müşteri ve siparişlerine **aynı** damga; zaten arşivli siparişin damgası değişmez.
 * İki store'a dokunan bu eylem tek yerde durur — ekran iki store'u ayrı ayrı çağırmaz.
 *
 * Müşteri yoksa `false`. `now` test edilebilirlik için parametreli.
 */
export function archiveCustomer(customerId: string, now: Date = new Date()): boolean {
  const at = now.toISOString();
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return false;
  const { orders, archiveOrders } = useMeasurementStore.getState();
  const plan = archiveCustomerPlan(customer, orders, at);

  // Önce müşteri: yok/geçersiz müşteri için siparişlere dokunulmaz.
  if (!useCustomerStore.getState().archiveCustomerRecord(customerId, at)) return false;
  archiveOrders(plan.orders.map((change) => change.after.id), at);
  return true;
}
