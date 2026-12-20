import { isArchived, type Customer } from './customer';
import { formatOrderNumber, type Order } from './order';

/**
 * Müşteri / sipariş arşiv işlemlerinin kararı (Web D9 §3): tablet store'ları ve web paneli aynı saf fonksiyonlardan
 * geçer. Saf: saat dışarıdan gelir, depo/ağ yok. Plan yalnız DEĞİŞEN kayıtları taşır (önceki + sonraki hal); boş plan
 * "yapılacak bir şey yok" demektir.
 */
export interface Change<T> {
  before: T;
  after: T;
}

export interface RecordPlan {
  customers: Change<Customer>[];
  orders: Change<Order>[];
}

const EMPTY_PLAN: RecordPlan = { customers: [], orders: [] };

/**
 * Müşteriyi ve AKTİF siparişlerini arşivler (Kalıcılık §6c). Hepsine AYNI damga yazılır; zaten arşivli müşterinin ya da
 * siparişin damgası değişmez (o, müşteriden önce kendi başına arşivlenmişti).
 */
export function archiveCustomerPlan(customer: Customer, orders: readonly Order[], at: string): RecordPlan {
  return {
    customers: isArchived(customer) ? [] : [{ before: customer, after: { ...customer, archivedAt: at } }],
    orders: orders
      .filter((order) => order.customerId === customer.id && !isArchived(order))
      .map((order) => ({ before: order, after: { ...order, archivedAt: at } })),
  };
}

/** Siparişi arşivler (silme değil). Zaten arşivliyse boş plan, damga değişmez. */
export function archiveOrderPlan(order: Order, at: string): RecordPlan {
  if (isArchived(order)) return EMPTY_PLAN;
  return { customers: [], orders: [{ before: order, after: { ...order, archivedAt: at } }] };
}

/**
 * Müşteriyi arşivden çıkarır (Arşiv Arama A-f): yalnız müşterinin damgasını taşıyan siparişler (onunla birlikte
 * arşivlenenler) çıkar; ondan önce kendi başına arşivlenenler (farklı damga) arşivde kalır. Müşteri zaten aktifse boş plan.
 */
export function unarchiveCustomerPlan(customer: Customer, orders: readonly Order[]): RecordPlan {
  const stamp = customer.archivedAt;
  if (stamp === null) return EMPTY_PLAN;
  return {
    customers: [{ before: customer, after: { ...customer, archivedAt: null } }],
    orders: orders
      .filter((order) => order.customerId === customer.id && order.archivedAt === stamp)
      .map((order) => ({ before: order, after: { ...order, archivedAt: null } })),
  };
}

/**
 * Siparişi arşivden çıkarır (A-f). Müşterisi arşivliyse müşteri de çıkar (yoksa sipariş görünmez bir müşterinin altında
 * kalırdı), müşterinin diğer siparişlerine dokunulmaz. Sipariş zaten aktifse boş plan.
 */
export function unarchiveOrderPlan(order: Order, customer: Customer | undefined): RecordPlan {
  if (!isArchived(order)) return EMPTY_PLAN;
  return {
    customers:
      customer !== undefined && isArchived(customer)
        ? [{ before: customer, after: { ...customer, archivedAt: null } }]
        : [],
    orders: [{ before: order, after: { ...order, archivedAt: null } }],
  };
}


/** Müşteri arşiv onay gövdesi (tablet metniyle aynı). `activeOrderCount` arşivlenecek aktif sipariş sayısı. */
export function archiveCustomerMessage(name: string, activeOrderCount: number): string {
  const subject = activeOrderCount > 0 ? `${name} ve ${activeOrderCount} siparişi` : name;
  return `${subject} arşivlenir. Listeden kalkar, kaydı durur.`;
}

/** Sipariş arşiv onay gövdesi (tablet metniyle aynı). */
export function archiveOrderMessage(orderNumber: number): string {
  return `Sipariş ${formatOrderNumber(orderNumber)} arşivlenir. Listeden kalkar, kaydı durur.`;
}
