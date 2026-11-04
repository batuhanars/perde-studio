/**
 * Kalıcı silme onay metinleri (Teslim D-e, S1). Arşiv ve imza silmeyi engellemez
 * (Teslim S1b): aktif, arşivli, imzalı, imzasız her kayıt silinir; onay metni uyarır.
 */

import type { OrderContract } from './contract';
import { hasAnySignature } from './contract';
import type { Order } from './order';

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
