import { formatOrderNumber } from '@shared/domain/order';
import { useCatalogStore } from './catalogStore';
import { useCustomerStore } from './customerStore';
import { useMeasurementStore } from './measurementStore';
import { withMessage } from './messageStore';

/** İşlem mesajının kayıt türüne göre kısa yolları: "değişti mi" sorusu ilgili kayıttan okunur. */

/** `text` işlevse iş numarasıyla çağrılır (numara eylemden önce okunur: silinen işte de durur). */
export function withOrderMessage<T>(orderId: string, text: string | ((number: string) => string), action: () => T): T {
  const read = () => useMeasurementStore.getState().orders.find((order) => order.id === orderId);
  const target = read();
  if (target === undefined) return action();
  return withMessage(typeof text === 'string' ? text : text(formatOrderNumber(target.number)), read, action);
}

export function withCustomerMessage<T>(text: string, action: () => T): T {
  return withMessage(text, () => useCustomerStore.getState().customers, action);
}

type CatalogKey = 'fabrics' | 'brands' | 'pleatTypes' | 'productVariants' | 'contractClauses' | 'settings';

export function withCatalogMessage<T>(key: CatalogKey, text: string, action: () => T): T {
  return withMessage(text, () => useCatalogStore.getState()[key], action);
}
