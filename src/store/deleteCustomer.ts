import { canDeleteCustomer } from '../domain/deletion';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';

/**
 * Müşteriyi ve bütün siparişlerini kalıcı siler (Teslim D-f). `archiveCustomer`
 * gibi iki store'a dokunan eylem tek yerde durur. Kuralı kendisi denetler
 * (`canDeleteCustomer`): müşteri arşivli değilse ya da herhangi bir siparişinde
 * imza varsa hiçbir şeye dokunmaz, `false` döner. Çıkarılan kayıtlar için
 * persister farkı çocuk satırlarıyla birlikte tombstone (`deleted = 1`) yazar;
 * yeni bir yazım yolu yoktur.
 */
export function deleteCustomer(customerId: string): boolean {
  const customer = useCustomerStore.getState().customers.find((candidate) => candidate.id === customerId);
  if (customer === undefined) return false;
  if (!canDeleteCustomer(customer, useMeasurementStore.getState().orders).ok) return false;

  // Önce siparişler: sipariş satırı müşteriye FK ile bağlı, kayıtlı durumda ebeveyn sonra gider.
  if (!useMeasurementStore.getState().deleteOrdersOfCustomer(customerId)) return false;
  return useCustomerStore.getState().removeCustomerRecord(customerId);
}
