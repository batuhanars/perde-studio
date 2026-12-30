import { isOrderInRange, orderDay, type DateRange } from './archiveSearch';
import { isOrderCancelled, isOrderCompleted, isOrderLocked, orderBadge, paymentMethodLabel, PAYMENT_METHODS, type Order, type PaymentMethod } from './order';
import { balanceView, orderMoney, type OrderMoney } from './orderSummary';
import { layerTotal, roundMoney } from './pricing';
import { isIncluded } from './product';
import { PRODUCT_TYPES, productTypeLabel, type ProductType } from './productTypes';

/** "En çok satan türler" listesinin uzunluğu (Teslim Revize BL). */
export const REPORT_TOP_TYPE_LIMIT = 5;
export const UNSPECIFIED_METHOD_LABEL = 'Belirtilmedi';
/** Alınan Ödeme'nin ayrımı (BO §4), işin bugünkü durumuna göre. */
export const RECEIVED_COMPLETED_LABEL = 'Tamamlanan işlerden';
export const RECEIVED_ADVANCE_LABEL = 'Ön ödeme (iş sürüyor)';

export interface ReportInput {
  orders: readonly Order[];
  range: DateRange;
  /** Bugün (`YYYY-MM-DD`); şimdilik hesapta kullanılmaz, çağıranın "bugün itibarıyla" bağlamı için saklanır. */
  today: string;
}

export interface ReportMethodAmount {
  key: PaymentMethod | 'unspecified';
  label: string;
  amount: number;
}

export interface ReportTypeRow {
  type: ProductType;
  label: string;
  /** Siparişe dahil katman sayısı. */
  count: number;
  amount: number;
}

export interface Report {
  range: DateRange;
  today: string;
  /** Aralıktaki tamamlanmış, iptal olmayan işlerin Genel Toplamı. */
  revenue: { total: number; orderCount: number; missingPriceOrderCount: number };
  /** İptal olmayan işlerde aralıkta alınan kapora + ödemeler; türe göre (yalnız tutarı olanlar). */
  received: { total: number; completed: number; advance: number; byMethod: ReportMethodAmount[] };
  /** Aralıktan bağımsız: tamamlanmış, iptal olmayan, Kalan > 0. */
  pending: { total: number; orderCount: number };
  /** Devam eden işler: onaylanmış, henüz tamamlanmamış. `total` kalan tutar (fazla ödeme düşülmez); ciroya ve alacağa karışmaz. */
  ongoing: { total: number; orderCount: number };
  /** Aralıktan bağımsız açık işler + aralıkta iptal edilenler. */
  open: { total: number; draft: number; measuring: number; missing: number; onHold: number; cancelledInRange: number };
  topTypes: ReportTypeRow[];
}

const METHOD_ORDER: readonly (PaymentMethod | 'unspecified')[] = [...PAYMENT_METHODS.map((method) => method.value), 'unspecified'];

export function methodLabel(key: PaymentMethod | 'unspecified'): string {
  return key === 'unspecified' ? UNSPECIFIED_METHOD_LABEL : paymentMethodLabel(key);
}

function inRange(day: string, range: DateRange): boolean {
  return day >= range.from && day <= range.to;
}

/** Kaporanın günü (BO §2): yazılmamışsa iş günü. */
export function depositDay(order: Pick<Order, 'depositOn' | 'orderDate'>): string {
  return order.depositOn ?? orderDay(order.orderDate);
}

/** Alınan bir para: kapora kendi gününde (yoksa iş gününde), ödeme kendi gününde (`YYYY-MM-DD`). */
export interface Collection {
  day: string;
  kind: 'deposit' | 'payment';
  method: PaymentMethod | null;
  amount: number;
}

/** İşin aralıktaki tahsilatları (yalnız tutarı olanlar). İptal işin süzülmesi çağıranındır. */
export function collectionsInRange(order: Order, money: OrderMoney, range: DateRange): Collection[] {
  const all: Collection[] = [
    { day: depositDay(order), kind: 'deposit', method: order.depositMethod, amount: money.deposit },
    ...order.payments.map((payment): Collection => ({ day: payment.paidOn, kind: 'payment', method: payment.method, amount: payment.amount })),
  ];
  return all.map((entry) => ({ ...entry, amount: roundMoney(entry.amount) })).filter((entry) => entry.amount > 0 && inRange(entry.day, range));
}

/** Ciroya giren iş: tamamlanmış, iptal değil, iş tarihi aralıkta. */
export function isRevenueOrder(order: Order, range: DateRange): boolean {
  return !isOrderCancelled(order) && isOrderCompleted(order) && isOrderInRange(order.orderDate, range);
}

/** Açık alacak: tamamlanmış, iptal değil, Kalan > 0 (aralıktan bağımsız). */
export function isReceivableOrder(order: Order, money: OrderMoney): boolean {
  return !isOrderCancelled(order) && isOrderCompleted(order) && money.remaining > 0;
}

export function hasMissingPrice(money: OrderMoney): boolean {
  return money.missingPriceCount > 0 || money.missingItemPriceCount > 0;
}

/** Devam eden işler (onaylanmış, tamamlanmamış, iptal olmayan): sayı ve kalan tutar toplamı. */
export function ongoingJobs(orders: readonly Order[]): { total: number; orderCount: number } {
  const ongoing = orders.filter((order) => !isOrderCancelled(order) && isOrderLocked(order) && !isOrderCompleted(order));
  const total = ongoing.reduce((sum, order) => sum + Math.max(0, orderMoney(order).remaining), 0);
  return { total: roundMoney(total), orderCount: ongoing.length };
}

export type JobBalance = { kind: 'remaining' | 'overpaid' | 'unpriced'; amount: number } | { kind: 'paid' };

/**
 * İş satırındaki para: yalnız onaylanmış ya da tamamlanmış (iptal olmayan) işte kalan tutar ya da "Ödendi". Fiyatı eksik işte
 * "Ödendi" denmez (toplam henüz belli değil).
 */
export function jobBalance(order: Order): JobBalance | null {
  if (!isOrderLocked(order) || isOrderCancelled(order)) return null;
  const money = orderMoney(order);
  const { kind } = balanceView(money);
  if (kind === 'unpriced') return { kind, amount: roundMoney(money.grandTotal - money.remaining) };
  if (kind === 'overpaid') return { kind, amount: -money.remaining };
  if (money.remaining > 0) return { kind: 'remaining', amount: money.remaining };
  return hasMissingPrice(money) ? null : { kind: 'paid' };
}

/**
 * Rapor (Teslim Revize BL): saf hesap. Para yalnız `orderMoney`dan; durum `orderBadge`/`isOrderCancelled`/`isOrderLocked`.
 * Silinmiş iş state'te zaten yoktur; arşivli dahil; iptal işin hiçbir tutarı hiçbir rakama girmez.
 */
export function buildReport({ orders, range, today }: ReportInput): Report {
  let revenueTotal = 0;
  let revenueCount = 0;
  let missingPriceOrders = 0;
  let pendingTotal = 0;
  let pendingCount = 0;
  let draft = 0;
  let measuring = 0;
  let missing = 0;
  let onHold = 0;
  let cancelledInRange = 0;
  let receivedTotal = 0;
  let receivedCompleted = 0;
  const methodTotals = new Map<PaymentMethod | 'unspecified', number>();
  const typeTotals = new Map<ProductType, { count: number; amount: number }>();

  function addReceived(amount: number, method: PaymentMethod | null): void {
    receivedTotal += amount;
    const key = method ?? 'unspecified';
    methodTotals.set(key, (methodTotals.get(key) ?? 0) + amount);
  }

  for (const order of orders) {
    if (isOrderCancelled(order)) {
      if (order.cancelledAt !== null && isOrderInRange(order.cancelledAt, range)) cancelledInRange += 1;
      continue;
    }
    const money = orderMoney(order);

    for (const entry of collectionsInRange(order, money, range)) {
      addReceived(entry.amount, entry.method);
      if (isOrderCompleted(order)) receivedCompleted += entry.amount;
    }

    if (isOrderLocked(order)) {
      if (isReceivableOrder(order, money)) {
        pendingTotal += money.remaining;
        pendingCount += 1;
      }
      if (isRevenueOrder(order, range)) {
        revenueTotal += money.grandTotal;
        revenueCount += 1;
        if (hasMissingPrice(money)) missingPriceOrders += 1;
        for (const room of order.rooms) {
          for (const win of room.windows) {
            for (const layer of win.productLayers) {
              if (!isIncluded(layer)) continue;
              const entry = typeTotals.get(layer.type) ?? { count: 0, amount: 0 };
              typeTotals.set(layer.type, { count: entry.count + 1, amount: entry.amount + layerTotal(layer) });
            }
          }
        }
      }
      continue;
    }

    const tone = orderBadge(order).tone;
    if (tone === 'draft') draft += 1;
    else if (tone === 'measuring') measuring += 1;
    else if (tone === 'missing') missing += 1;
    else if (tone === 'onHold') onHold += 1;
  }

  const typeOrder = PRODUCT_TYPES.map((definition) => definition.type);
  const topTypes = [...typeTotals.entries()]
    .map(([type, value]) => ({ type, label: productTypeLabel(type), count: value.count, amount: roundMoney(value.amount) }))
    .sort((a, b) => b.amount - a.amount || typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type))
    .slice(0, REPORT_TOP_TYPE_LIMIT);

  return {
    range,
    today,
    revenue: { total: roundMoney(revenueTotal), orderCount: revenueCount, missingPriceOrderCount: missingPriceOrders },
    received: {
      total: roundMoney(receivedTotal),
      completed: roundMoney(receivedCompleted),
      advance: roundMoney(receivedTotal - receivedCompleted),
      byMethod: METHOD_ORDER.filter((key) => methodTotals.has(key)).map((key) => ({ key, label: methodLabel(key), amount: roundMoney(methodTotals.get(key) ?? 0) })),
    },
    pending: { total: roundMoney(pendingTotal), orderCount: pendingCount },
    ongoing: ongoingJobs(orders),
    open: { total: draft + measuring + missing + onHold, draft, measuring, missing, onHold, cancelledInRange },
    topTypes,
  };
}

export type ReportPreset = 'today' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'thisYear';

/** Seçim listesindeki sıra (panel); tablet kendi kısa listesini kullanır. */
export const REPORT_PRESETS: readonly ReportPreset[] = ['today', 'thisWeek', 'thisMonth', 'lastMonth', 'thisYear'];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function lastDayOf(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Takvim günü kaydırma (`YYYY-MM-DD`), saat dilimi etkisiz. */
function shiftDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Hazır aralıklar (bugüne göre, `YYYY-MM-DD`): bugün, bu hafta (pazartesi–pazar), bu ay, geçen ay (ocakta önceki yılın aralığı), bu yıl. */
export function reportPresetRange(preset: ReportPreset, today: string): DateRange {
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'thisWeek') {
    const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    const from = shiftDays(today, -sinceMonday);
    return { from, to: shiftDays(from, 6) };
  }
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (preset === 'thisYear') return { from: `${year}-01-01`, to: `${year}-12-31` };
  const target = preset === 'thisMonth' ? { year, month } : month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  return {
    from: `${target.year}-${pad(target.month)}-01`,
    to: `${target.year}-${pad(target.month)}-${pad(lastDayOf(target.year, target.month))}`,
  };
}

/** Aralığın hazır karşılığı; elle seçilmişse `null`. */
export function reportPresetOf(range: DateRange, today: string): ReportPreset | null {
  return (
    REPORT_PRESETS.find((preset) => {
      const target = reportPresetRange(preset, today);
      return target.from === range.from && target.to === range.to;
    }) ?? null
  );
}

export interface ReportComparison {
  preset: ReportPreset;
  range: DateRange;
}

/**
 * Hazır aralığın kıyas dönemi. Süren dönem (bu hafta, bu ay, bu yıl) önceki dönemin aynı gününe kadar olan kısmıyla kıyaslanır:
 * yarım ay tam ayla kıyaslanırsa hep düşüş görünür. Elle seçilen aralıkta kıyas yok (`null`).
 */
export function reportComparison(range: DateRange, today: string): ReportComparison | null {
  const preset = reportPresetOf(range, today);
  if (preset === null) return null;
  const day = Number(today.slice(8, 10));
  if (preset === 'today') return { preset, range: { from: shiftDays(today, -1), to: shiftDays(today, -1) } };
  if (preset === 'thisWeek') return { preset, range: { from: shiftDays(range.from, -7), to: shiftDays(today, -7) } };
  if (preset === 'lastMonth') return { preset, range: reportPresetRange('lastMonth', range.from) };
  if (preset === 'thisMonth') {
    const { from, to } = reportPresetRange('lastMonth', today);
    return { preset, range: { from, to: `${from.slice(0, 8)}${pad(Math.min(day, Number(to.slice(8, 10))))}` } };
  }
  const year = Number(today.slice(0, 4)) - 1;
  const month = Number(today.slice(5, 7));
  return { preset, range: { from: `${year}-01-01`, to: `${year}-${pad(month)}-${pad(Math.min(day, lastDayOf(year, month)))}` } };
}

/** Yüzde değişim (tam sayı); önceki dönem 0 ise anlamlı yüzde yoktur (`null`). */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}

const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function dayMonth(day: string): { day: number; month: number; year: number } {
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)), day: Number(day.slice(8, 10)) };
}

/** "1–31 Aralık 2026", ay/yıl farklıysa "28 Kasım – 3 Aralık 2026" ya da yıllar da farklıysa tam gün adlarıyla. */
export function formatReportRange(range: DateRange): string {
  const from = dayMonth(range.from);
  const to = dayMonth(range.to);
  const name = (month: number) => MONTH_NAMES[month - 1];
  if (from.year === to.year && from.month === to.month) {
    return from.day === to.day ? `${from.day} ${name(from.month)} ${from.year}` : `${from.day}–${to.day} ${name(to.month)} ${to.year}`;
  }
  if (from.year === to.year) return `${from.day} ${name(from.month)} – ${to.day} ${name(to.month)} ${to.year}`;
  return `${from.day} ${name(from.month)} ${from.year} – ${to.day} ${name(to.month)} ${to.year}`;
}
