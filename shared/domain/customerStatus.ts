import { isOrderCancelled, isOrderLocked, isOrderOpen, orderBadge, type Order, type OrderBadge } from './order';
import { deliveryDateFromPicker } from './orderSummary';

/**
 * Müşteri listesi durum çipleri ve kart rozeti (Teslim Revize BE §5). Tablet ve web paneli aynı saf fonksiyonları
 * kullanır. Girdi: ARŞİVLENMEMİŞ siparişler (çağıran `activeOrders` ile süzer); iptal sipariş de dahildir, rozeti "İptal".
 */

/** Durum çipi: Tümü · Açık · Tamamlandı · İptal. "Taslak / Ölçü alınıyor / Eksik ölçü var" ayrı çip DEĞİL. */
export type CustomerStatusFilter = 'all' | 'open' | 'completed' | 'cancelled';

export const CUSTOMER_STATUS_FILTERS: readonly { value: CustomerStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'open', label: 'Açık' },
  { value: 'completed', label: 'Tamamlandı' },
  { value: 'cancelled', label: 'İptal' },
];

export type CustomerOrderForStatus = Pick<Order, 'id' | 'customerId' | 'orderDate' | 'number' | 'status' | 'lockedAt' | 'cancelledAt' | 'rooms'>;

export interface CustomerStatusSummary {
  /** Son sipariş: en yeni oluşturulan (gün yeniden eskiye, aynı günde numara büyük). */
  last: CustomerOrderForStatus;
  /** Son siparişin rozeti (kartta gösterilir). */
  badge: OrderBadge;
  /** Müşterinin bütün açık siparişleri (son sipariş dahil). */
  openCount: number;
  /** "+N açık": son sipariş HARİÇ açık sipariş sayısı. */
  openOthers: number;
}

/** `archiveSearch.compareOrdersNewestFirst` ile aynı sıra (gün yeniden eskiye, aynı günde numara büyük); döngüsel import olmasın diye burada. */
function compareNewestFirst(a: Pick<Order, 'orderDate' | 'number'>, b: Pick<Order, 'orderDate' | 'number'>): number {
  const dayA = deliveryDateFromPicker(new Date(a.orderDate));
  const dayB = deliveryDateFromPicker(new Date(b.orderDate));
  if (dayA !== dayB) return dayA < dayB ? 1 : -1;
  return b.number - a.number;
}

/** Müşteri başına özet, tek geçişte. Siparişi olmayan müşteri haritada yoktur. */
export function customerStatusSummaries(orders: readonly CustomerOrderForStatus[]): Map<string, CustomerStatusSummary> {
  const lastBy = new Map<string, CustomerOrderForStatus>();
  const openBy = new Map<string, number>();
  for (const order of orders) {
    const current = lastBy.get(order.customerId);
    if (current === undefined || compareNewestFirst(order, current) < 0) lastBy.set(order.customerId, order);
    if (isOrderOpen(order)) openBy.set(order.customerId, (openBy.get(order.customerId) ?? 0) + 1);
  }
  const summaries = new Map<string, CustomerStatusSummary>();
  for (const [customerId, last] of lastBy) {
    const openCount = openBy.get(customerId) ?? 0;
    summaries.set(customerId, { last, badge: orderBadge(last), openCount, openOthers: openCount - (isOrderOpen(last) ? 1 : 0) });
  }
  return summaries;
}

/** Müşteri çipe uyar mı: Açık = en az bir açık sipariş; Tamamlandı / İptal = SON siparişi öyle olan. Siparişsiz müşteri yalnız "Tümü"nde. */
export function matchesCustomerStatus(summary: CustomerStatusSummary | undefined, filter: CustomerStatusFilter): boolean {
  if (filter === 'all') return true;
  if (summary === undefined) return false;
  if (filter === 'open') return summary.openCount > 0;
  if (filter === 'cancelled') return isOrderCancelled(summary.last);
  return isOrderLocked(summary.last) && !isOrderCancelled(summary.last);
}

/** Kartta son sipariş rozetinin yanındaki "+N açık" metni; N = 0 ise `null`. */
export function moreOpenLabel(summary: CustomerStatusSummary | undefined): string | null {
  return summary === undefined || summary.openOthers <= 0 ? null : `+${summary.openOthers} açık`;
}
