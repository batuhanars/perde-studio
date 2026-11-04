/**
 * Kalıcı silme kuralları (Teslim D-e). Silme yalnız Arşiv ekranından yapılır:
 * önce arşivle, sonra sil. İmzalı kayıt da silinir (Teslim S1, onay metni uyarır).
 * Saf fonksiyonlar: ekran engel metnini sonuçtan okur, store eylemleri kuralı kendileri
 * de denetler (ekran tek koruma değildir).
 */

import type { OrderContract } from './contract';
import { hasAnySignature } from './contract';
import type { Customer } from './customer';
import { isArchived } from './customer';
import type { Order } from './order';

const NOT_ARCHIVED_REASON = 'Silmeden önce arşivlenmeli.';

export type DeleteDecision = { ok: true } | { ok: false; reason: string };

/** Sipariş silinebilir: yalnız arşivli olması yeter; imza engel değildir (Teslim S1). */
export function canDeleteOrder(
  order: Pick<Order, 'archivedAt'>,
  _contract?: OrderContract | null
): DeleteDecision {
  if (!isArchived(order)) return { ok: false, reason: NOT_ARCHIVED_REASON };
  return { ok: true };
}

/**
 * Müşteri silinebilir: yalnız arşivli olması yeter; imzalı sipariş engel değildir
 * (Teslim S1).
 */
export function canDeleteCustomer(
  customer: Pick<Customer, 'id' | 'archivedAt'>,
  _orders?: readonly Pick<Order, 'customerId' | 'contract'>[]
): DeleteDecision {
  if (!isArchived(customer)) return { ok: false, reason: NOT_ARCHIVED_REASON };
  return { ok: true };
}

/** Müşterinin silinmemiş siparişleri arasında en az bir imzası olan sözleşme sayısı. */
export function countSignedContracts(
  customerId: string,
  orders: readonly Pick<Order, 'customerId' | 'contract'>[]
): number {
  return orders.filter((order) => order.customerId === customerId && hasAnySignature(order.contract)).length;
}

/** Sipariş silme onay metni (Teslim S1). */
export function orderDeleteMessage(contract: OrderContract | null | undefined): string {
  return hasAnySignature(contract)
    ? 'İmzalı sözleşmesi de silinecek. Bu işlem geri alınamaz.'
    : 'Bu işlem geri alınamaz.';
}

/** Müşteri silme onay metni (Teslim S1): sipariş sayısı N, imzalı sözleşme sayısı M. */
export function customerDeleteMessage(orderCount: number, signedCount: number): string {
  if (orderCount === 0) return 'Müşteri kalıcı olarak silinecek. Bu işlem geri alınamaz.';
  const base = `Müşteri ve ${orderCount} siparişi kalıcı olarak silinecek.`;
  return signedCount > 0
    ? `${base} ${signedCount} imzalı sözleşme de silinecek. Bu işlem geri alınamaz.`
    : `${base} Bu işlem geri alınamaz.`;
}
