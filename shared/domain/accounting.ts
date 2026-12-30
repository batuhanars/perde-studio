/**
 * Muhasebe (Web Rapor + Muhasebe contract §1): saf hesap. Ciro, tahsilat ve alacak kuralları `report.ts`ten,
 * para yalnız `orderMoney`dan gelir; bu dosya aynı rakamları aylara, işlere, tahsilatlara ve müşterilere açar.
 * Silinmiş iş state'te zaten yoktur; arşivli dahil; iptal işin hiçbir tutarı girmez.
 */

import { istanbulDayKey } from './accountAccess';
import { orderDay, type DateRange } from './archiveSearch';
import { isArchived, type Customer } from './customer';
import { roomMissing } from './missing';
import { isOrderCancelled, isOrderCompleted, isOrderOnHold, isOrderOpen, orderBadge, type Order, type PaymentMethod } from './order';
import { deliveryDateToPickerValue, orderMoney } from './orderSummary';
import {
  collectionsInRange,
  hasMissingPrice,
  isReceivableOrder,
  isRevenueOrder,
  methodLabel,
  reportPresetRange,
  type Collection,
} from './report';
import { roundMoney } from './pricing';

type CustomerName = Pick<Customer, 'id' | 'name'>;

const DAY_MS = 86_400_000;

/** İki gün arası tam gün (`to − from`), takvim günü olarak (`YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function nameLookup(customers: readonly CustomerName[]): (id: string) => string | null {
  const names = new Map(customers.map((customer) => [customer.id, customer.name]));
  return (id) => names.get(id) ?? null;
}

export interface MonthPoint {
  /** `YYYY-MM`. */
  month: string;
  revenue: number;
  received: number;
}

/**
 * Bu ay dahil son `months` ay, eskiden yeniye. Rakamlar o ayın `buildReport`uyla aynıdır (aynı kurallar, testle
 * bağlı); ay ay `buildReport` çağırmak yerine tek geçiş: `orderMoney` iş başına bir kez (ana sayfa her canlı
 * yenilemede hesaplar).
 */
export function monthlySeries(orders: readonly Order[], today: string, months: number): MonthPoint[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const points = Array.from({ length: months }, (_, index): MonthPoint => {
    const first = new Date(Date.UTC(year, month - months + index, 1)).toISOString().slice(0, 10);
    return { month: first.slice(0, 7), revenue: 0, received: 0 };
  });
  const byMonth = new Map(points.map((point) => [point.month, point]));
  const range = { from: `${points[0].month}-01`, to: reportPresetRange('thisMonth', today).to };

  for (const order of orders) {
    if (isOrderCancelled(order)) continue;
    const money = orderMoney(order);
    for (const entry of collectionsInRange(order, money, range)) {
      const point = byMonth.get(entry.day.slice(0, 7));
      if (point) point.received += entry.amount;
    }
    if (!isRevenueOrder(order, range)) continue;
    const point = byMonth.get(orderDay(order.orderDate).slice(0, 7));
    if (point) point.revenue += money.grandTotal;
  }

  return points.map((point) => ({ ...point, revenue: roundMoney(point.revenue), received: roundMoney(point.received) }));
}

export interface CompletedJob {
  orderId: string;
  number: number;
  customerId: string;
  /** Müşteri bulunamazsa `null`. */
  customerName: string | null;
  /** İş tarihi (`YYYY-MM-DD`). */
  orderDay: string;
  /** Tamamlanma anı (ISO). */
  completedAt: string;
  deliveryDate: string | null;
  grandTotal: number;
  /** Kapora + ödemeler (aralıktan bağımsız). */
  paid: number;
  remaining: number;
  missingPrice: boolean;
}

/** Ciroya giren işler, iş tarihine göre artan (eşitse iş numarası). */
export function completedJobs(orders: readonly Order[], customers: readonly CustomerName[], range: DateRange): CompletedJob[] {
  const nameOf = nameLookup(customers);
  return orders
    .filter((order) => isRevenueOrder(order, range))
    .map((order) => {
      const money = orderMoney(order);
      return {
        orderId: order.id,
        number: order.number,
        customerId: order.customerId,
        customerName: nameOf(order.customerId),
        orderDay: orderDay(order.orderDate),
        completedAt: order.completedAt as string,
        deliveryDate: order.deliveryDate,
        grandTotal: money.grandTotal,
        paid: roundMoney(money.deposit + money.paymentsTotal),
        remaining: money.remaining,
        missingPrice: hasMissingPrice(money),
      };
    })
    .sort((a, b) => a.orderDay.localeCompare(b.orderDay) || a.number - b.number);
}

export interface ReceivedPayment {
  orderId: string;
  number: number;
  customerId: string;
  customerName: string | null;
  day: string;
  kind: Collection['kind'];
  method: PaymentMethod | null;
  /** Türsüz kayıtta "Belirtilmedi". */
  methodLabel: string;
  amount: number;
  /** İş bugün tamamlanmış mı (BO §4); değilse ön ödeme. */
  completed: boolean;
}

/** Aralıkta alınan kapora ve ödemeler (tamamlanmamış işlerinki dahil), tarih artan (eşitse iş numarası). */
export function receivedPayments(orders: readonly Order[], customers: readonly CustomerName[], range: DateRange): ReceivedPayment[] {
  const nameOf = nameLookup(customers);
  return orders
    .filter((order) => !isOrderCancelled(order))
    .flatMap((order) =>
      collectionsInRange(order, orderMoney(order), range).map((entry) => ({
        orderId: order.id,
        number: order.number,
        customerId: order.customerId,
        customerName: nameOf(order.customerId),
        ...entry,
        methodLabel: methodLabel(entry.method ?? 'unspecified'),
        completed: isOrderCompleted(order),
      }))
    )
    .sort((a, b) => a.day.localeCompare(b.day) || a.number - b.number);
}

export type AgeBucketKey = '0-30' | '31-60' | '61-90' | '90+';

/** Alacak yaşı dilimleri: üst sınır dahil. */
const AGE_BUCKETS: readonly { key: AgeBucketKey; maxDays: number }[] = [
  { key: '0-30', maxDays: 30 },
  { key: '31-60', maxDays: 60 },
  { key: '61-90', maxDays: 90 },
  { key: '90+', maxDays: Number.POSITIVE_INFINITY },
];

export interface ReceivableJob {
  orderId: string;
  number: number;
  orderDay: string;
  completedAt: string;
  remaining: number;
  /** Tamamlanma gününden bugüne tam gün (İstanbul takvimi). */
  waitingDays: number;
}

export interface ReceivableCustomer {
  customerId: string;
  customerName: string | null;
  total: number;
  jobs: ReceivableJob[];
}

export interface Receivables {
  total: number;
  orderCount: number;
  /** Kalan tutara göre azalan; işleri de kalan tutara göre azalan. */
  customers: ReceivableCustomer[];
  buckets: { key: AgeBucketKey; total: number; orderCount: number }[];
}

/** Bugün itibarıyla açık alacak: aralıktan bağımsız. */
export function receivables(orders: readonly Order[], customers: readonly CustomerName[], today: string): Receivables {
  const nameOf = nameLookup(customers);
  const byCustomer = new Map<string, ReceivableJob[]>();
  const buckets = AGE_BUCKETS.map(({ key }) => ({ key, total: 0, orderCount: 0 }));
  let total = 0;
  let orderCount = 0;

  for (const order of orders) {
    const money = orderMoney(order);
    if (!isReceivableOrder(order, money)) continue;
    const completedAt = order.completedAt as string;
    const waitingDays = Math.max(0, daysBetween(istanbulDayKey(Date.parse(completedAt)), today));
    const job = { orderId: order.id, number: order.number, orderDay: orderDay(order.orderDate), completedAt, remaining: money.remaining, waitingDays };
    byCustomer.set(order.customerId, [...(byCustomer.get(order.customerId) ?? []), job]);
    const bucket = buckets[AGE_BUCKETS.findIndex((entry) => waitingDays <= entry.maxDays)];
    bucket.total += money.remaining;
    bucket.orderCount += 1;
    total += money.remaining;
    orderCount += 1;
  }

  const rows = [...byCustomer.entries()].map(([customerId, jobs]) => ({
    customerId,
    customerName: nameOf(customerId),
    total: roundMoney(jobs.reduce((sum, job) => sum + job.remaining, 0)),
    jobs: [...jobs].sort((a, b) => b.remaining - a.remaining || a.number - b.number),
  }));
  rows.sort((a, b) => b.total - a.total || (a.customerName ?? '').localeCompare(b.customerName ?? '', 'tr'));

  return {
    total: roundMoney(total),
    orderCount,
    customers: rows,
    buckets: buckets.map((bucket) => ({ ...bucket, total: roundMoney(bucket.total) })),
  };
}

/** En yüksek alacaklı işler (ana sayfanın kısa listesi); eşit tutarda küçük iş numarası önce. */
export function topReceivables(data: Receivables, count: number): (ReceivableJob & { customerName: string | null })[] {
  return data.customers
    .flatMap((customer) => customer.jobs.map((job) => ({ ...job, customerName: customer.customerName })))
    .sort((a, b) => b.remaining - a.remaining || a.number - b.number)
    .slice(0, count);
}

export interface UpcomingDelivery {
  orderId: string;
  number: number;
  customerId: string;
  customerName: string | null;
  deliveryDate: string;
  /** Teslime kalan gün; eksi = tarih geçmiş. */
  daysLeft: number;
}

/** Tarihi geçen ve `withinDays` gün içindeki açık (tamamlanmamış, beklemede, iptal ve arşivli olmayan) işler, tarih artan. */
export function upcomingDeliveries(
  orders: readonly Order[],
  customers: readonly CustomerName[],
  today: string,
  withinDays: number
): UpcomingDelivery[] {
  const nameOf = nameLookup(customers);
  return orders
    .flatMap((order) => {
      const { deliveryDate } = order;
      if (deliveryDate === null || deliveryDateToPickerValue(deliveryDate) === null) return [];
      if (!isOrderOpen(order) || isOrderOnHold(order) || isArchived(order)) return [];
      const daysLeft = daysBetween(today, deliveryDate);
      if (daysLeft > withinDays) return [];
      return [{ orderId: order.id, number: order.number, customerId: order.customerId, customerName: nameOf(order.customerId), deliveryDate, daysLeft }];
    })
    .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate) || a.number - b.number);
}

export interface MissingMeasurementJob {
  orderId: string;
  number: number;
  customerId: string;
  customerName: string | null;
  orderDay: string;
  /** Eksik ölçü sayısı. */
  missing: number;
}

/**
 * Ölçüsü eksik açık işler: `buildReport`un "eksik ölçü" sayısıyla aynı küme (arşivli dahil), iş tarihi yeniden
 * eskiye (eşitse iş numarası büyükten).
 */
export function missingMeasurementJobs(orders: readonly Order[], customers: readonly CustomerName[]): MissingMeasurementJob[] {
  const nameOf = nameLookup(customers);
  return orders
    .filter((order) => isOrderOpen(order) && orderBadge(order).tone === 'missing')
    .map((order) => ({
      orderId: order.id,
      number: order.number,
      customerId: order.customerId,
      customerName: nameOf(order.customerId),
      orderDay: orderDay(order.orderDate),
      missing: order.rooms.reduce((sum, room) => sum + roomMissing(room).measurements, 0),
    }))
    .sort((a, b) => b.orderDay.localeCompare(a.orderDay) || b.number - a.number);
}
