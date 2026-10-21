/**
 * Kalıcı silme kuralları (Teslim D-e). Silme yalnız Arşiv ekranından yapılır:
 * önce arşivle, sonra sil. İmzalı sipariş silinemez; imzasız olabilir. Saf
 * fonksiyonlar: ekran engel metnini sonuçtan okur, store eylemleri kuralı kendileri
 * de denetler (ekran tek koruma değildir).
 */

import type { OrderContract } from './contract';
import { hasAnySignature } from './contract';
import type { Customer } from './customer';
import { isArchived } from './customer';
import type { Order } from './order';

export const ORDER_SIGNED_REASON = 'Bu siparişin imzalı sözleşmesi var, silinemez. Arşivde kalabilir.';
export const CUSTOMER_SIGNED_REASON = 'Bu müşterinin imzalı siparişi var, silinemez. Arşivde kalabilir.';
const NOT_ARCHIVED_REASON = 'Silmeden önce arşivlenmeli.';

export type DeleteDecision = { ok: true } | { ok: false; reason: string };

/** Sipariş silinebilir: arşivli VE sözleşmesinde hiç imza yok (tek imza bile engeller). */
export function canDeleteOrder(
  order: Pick<Order, 'archivedAt'>,
  contract: OrderContract | null | undefined
): DeleteDecision {
  if (!isArchived(order)) return { ok: false, reason: NOT_ARCHIVED_REASON };
  if (hasAnySignature(contract)) return { ok: false, reason: ORDER_SIGNED_REASON };
  return { ok: true };
}

/**
 * Müşteri silinebilir: arşivli VE müşterinin hiçbir (silinmemiş) siparişinde imza
 * yok; siparişin arşivli ya da aktif olması fark etmez. `orders` store'daki
 * siparişlerdir (silinenler zaten store'da yoktur); her siparişin sözleşmesi
 * kendi `contract` alanındadır.
 */
export function canDeleteCustomer(
  customer: Pick<Customer, 'id' | 'archivedAt'>,
  orders: readonly Pick<Order, 'customerId' | 'contract'>[]
): DeleteDecision {
  if (!isArchived(customer)) return { ok: false, reason: NOT_ARCHIVED_REASON };
  const signed = orders.some((order) => order.customerId === customer.id && hasAnySignature(order.contract));
  if (signed) return { ok: false, reason: CUSTOMER_SIGNED_REASON };
  return { ok: true };
}
