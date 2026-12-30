import type { DateRange } from './archiveSearch';
import type { CustomerFilter } from './customer';
import { isOrderCancelled, isOrderCompleted, isOrderOnHold, isOrderOpen, ON_HOLD_LABEL, orderBadge, type Order, type OrderBadge } from './order';
import { deliveryDateFromPicker } from './orderSummary';

/**
 * Müşteri listesi durum çipleri ve kart rozeti (Teslim Revize BE §5). Tablet ve web paneli aynı saf fonksiyonları
 * kullanır. Girdi: ARŞİVLENMEMİŞ siparişler (çağıran `activeOrders` ile süzer); iptal sipariş de dahildir, rozeti "İptal".
 */

/** Durum çipi: Tümü · Açık · Beklemede · Tamamlandı · İptal. "Taslak / Ölçü alınıyor / Eksik ölçü var" ayrı çip DEĞİL. */
export type CustomerStatusFilter = 'all' | 'open' | 'on_hold' | 'completed' | 'cancelled';

export const CUSTOMER_STATUS_FILTERS: readonly { value: CustomerStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'open', label: 'Açık' },
  { value: 'on_hold', label: ON_HOLD_LABEL },
  { value: 'completed', label: 'Tamamlandı' },
  { value: 'cancelled', label: 'İptal' },
];

export type CustomerOrderForStatus = Pick<Order, 'id' | 'customerId' | 'orderDate' | 'number' | 'status' | 'lockedAt' | 'completedAt' | 'cancelledAt' | 'onHoldAt' | 'rooms'>;

export interface CustomerStatusSummary {
  /** Son sipariş: en yeni oluşturulan (gün yeniden eskiye, aynı günde numara büyük). */
  last: CustomerOrderForStatus;
  /** Son siparişin rozeti (kartta gösterilir). */
  badge: OrderBadge;
  /** Müşterinin bütün açık siparişleri (son sipariş dahil). */
  openCount: number;
  /** Açık işlerin beklemede olanları. */
  onHoldCount: number;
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
  const onHoldBy = new Map<string, number>();
  for (const order of orders) {
    const current = lastBy.get(order.customerId);
    if (current === undefined || compareNewestFirst(order, current) < 0) lastBy.set(order.customerId, order);
    if (isOrderOpen(order)) openBy.set(order.customerId, (openBy.get(order.customerId) ?? 0) + 1);
    if (isOrderOnHold(order)) onHoldBy.set(order.customerId, (onHoldBy.get(order.customerId) ?? 0) + 1);
  }
  const summaries = new Map<string, CustomerStatusSummary>();
  for (const [customerId, last] of lastBy) {
    const openCount = openBy.get(customerId) ?? 0;
    summaries.set(customerId, { last, badge: orderBadge(last), openCount, onHoldCount: onHoldBy.get(customerId) ?? 0, openOthers: openCount - (isOrderOpen(last) ? 1 : 0) });
  }
  return summaries;
}

/** Müşteri çipe uyar mı: Açık / Beklemede = en az bir öyle sipariş; Tamamlandı / İptal = SON siparişi öyle olan. Siparişsiz müşteri yalnız "Tümü"nde. */
export function matchesCustomerStatus(summary: CustomerStatusSummary | undefined, filter: CustomerStatusFilter): boolean {
  if (filter === 'all') return true;
  if (summary === undefined) return false;
  if (filter === 'open') return summary.openCount > 0;
  if (filter === 'on_hold') return summary.onHoldCount > 0;
  return matchesOrderStatus(summary.last, filter);
}

/** Tek işin durum çipine uyması (müşteri detayındaki iş süzmesi de bunu kullanır). */
export function matchesOrderStatus(order: Partial<Pick<Order, 'cancelledAt' | 'onHoldAt' | 'lockedAt'>> & Pick<Order, 'completedAt'>, filter: CustomerStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'open') return isOrderOpen(order);
  if (filter === 'on_hold') return isOrderOnHold(order);
  if (filter === 'cancelled') return isOrderCancelled(order);
  return isOrderCompleted(order) && !isOrderCancelled(order);
}

/** Kartta son sipariş rozetinin yanındaki "+N açık" metni; N = 0 ise `null`. */
export function moreOpenLabel(summary: CustomerStatusSummary | undefined): string | null {
  return summary === undefined || summary.openOthers <= 0 ? null : `+${summary.openOthers} açık`;
}

/** Müşteri listesi grubu (Müşteri Gruplama §1): duruma sürükleme yok, durum işten türer; liste yalnız gruplanır. */
export type CustomerGroupKey = 'active' | 'completed' | 'cancelled' | 'new';

export interface CustomerGroup<T> {
  key: CustomerGroupKey;
  label: string;
  customers: T[];
}

/** Ekrandaki sıra. `filter`: grubun çip kuralı; "Yeni müşteri"nin çipi yoktur (arşivlenmemiş işi olmayan). */
const CUSTOMER_GROUPS: readonly { key: CustomerGroupKey; label: string; filter: CustomerStatusFilter | null }[] = [
  { key: 'active', label: 'Devam eden', filter: 'open' },
  { key: 'completed', label: 'Tamamlandı', filter: 'completed' },
  { key: 'cancelled', label: 'İptal', filter: 'cancelled' },
  { key: 'new', label: 'Yeni müşteri', filter: null },
];

/**
 * Müşterileri durum çiplerinin kuralıyla gruplar; ilk uyan grup alır (açık işi olan hep "Devam eden"dedir).
 * Grup içi sıra verilen listenin sırasıdır; boş grup dönmez. Arşivde işi olmayan müşteri "Yeni" değildir, "İş açılmamış" yazar.
 */
export function groupCustomers<T extends { id: string }>(
  customers: readonly T[],
  summaries: ReadonlyMap<string, CustomerStatusSummary>,
  archived = false,
): CustomerGroup<T>[] {
  const members = new Map<CustomerGroupKey, T[]>();
  for (const customer of customers) {
    const summary = summaries.get(customer.id);
    const group = CUSTOMER_GROUPS.find((g) => g.filter !== null && matchesCustomerStatus(summary, g.filter));
    const key = group?.key ?? 'new';
    const list = members.get(key);
    if (list === undefined) members.set(key, [customer]);
    else list.push(customer);
  }
  return CUSTOMER_GROUPS.flatMap(({ key, label }) => {
    const list = members.get(key);
    return list === undefined ? [] : [{ key, label: archived && key === 'new' ? 'İş açılmamış' : label, customers: list }];
  });
}

export interface JobGroup<T> {
  key: CustomerGroupKey;
  label: string;
  jobs: T[];
}

/** Telefonun iş listesi: müşteri gruplarının aynısı, iş başına. Grup içi sıra listeninki; boş grup dönmez. */
export function groupJobs<T extends { order: Parameters<typeof matchesOrderStatus>[0] }>(jobs: readonly T[]): JobGroup<T>[] {
  return CUSTOMER_GROUPS.flatMap(({ key, label, filter }) => {
    if (filter === null) return [];
    const list = jobs.filter(({ order }) => matchesOrderStatus(order, filter));
    return list.length === 0 ? [] : [{ key, label, jobs: list }];
  });
}

/** Gruplar yalnız süzgeç yokken görünür: arama boş, tarih yok, iki çip satırı da "Tümü". */
export function isUnfilteredCustomerList(filters: {
  query: string;
  range: DateRange | null;
  filter: CustomerFilter;
  status: CustomerStatusFilter;
}): boolean {
  return filters.query.trim() === '' && filters.range === null && filters.filter === 'all' && filters.status === 'all';
}
