import { isArchived, type Customer } from './customer';
import { isOrderCancelled, isOrderCompleted, isOrderOnHold, type Order } from './order';
import { deliveryDateToPickerValue } from './orderSummary';

/** Teslim takvimi (panel `/calendar`): işler teslim gününe dizilir. Arşivli ve iptal işler takvime girmez; bekleyen iş teslim gününde görünmez (BO §1). */

/** `overdue` = günü geçmiş ve tamamlanmamış. */
export type DeliveryState = 'overdue' | 'open' | 'completed';

export interface DeliveryJob {
  orderId: string;
  number: number;
  customerName: string | null;
  state: DeliveryState;
}

/** Montaj satırı: saati ve aranacak telefonuyla (TM1 §3). */
export interface InstallationRow extends DeliveryJob {
  time: string | null;
  phone: string | null;
}

export interface DeliveryCalendar {
  /** `YYYY-MM-DD` → o günün işleri: önce tamamlanmamışlar, sonra iş numarası. */
  byDay: Record<string, DeliveryJob[]>;
  /** Teslim tarihi girilmemiş (ya da bozuk), montaj günü de olmayan açık işler, yeniden eskiye. */
  undated: DeliveryJob[];
  /** Montaj günü → o günün işleri; montajsız teslim edilen iş girmez. Saat sırasıyla, saatsizler sonda. */
  installationsByDay: Record<string, InstallationRow[]>;
}

const DAY_MS = 86_400_000;
const WEEK = 7;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && MONTH.test(value);
}

/** `2026-12` + 1 → `2027-01`. */
export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Ay görünümünün günleri: pazartesi başlar, haftalar komşu ayın günleriyle tamamlanır. */
export function monthGridDays(month: string): string[] {
  const [year, index] = month.split('-').map(Number);
  const first = Date.UTC(year, index - 1, 1);
  const lead = (new Date(first).getUTCDay() + WEEK - 1) % WEEK;
  const monthLength = new Date(Date.UTC(year, index, 0)).getUTCDate();
  const count = Math.ceil((lead + monthLength) / WEEK) * WEEK;
  return Array.from({ length: count }, (_, i) => new Date(first + (i - lead) * DAY_MS).toISOString().slice(0, 10));
}

export function deliveryCalendar(
  orders: readonly Order[],
  customers: readonly Pick<Customer, 'id' | 'name' | 'phone'>[],
  today: string
): DeliveryCalendar {
  const names = new Map(customers.map((customer) => [customer.id, customer.name]));
  const phones = new Map(customers.map((customer) => [customer.id, customer.phone]));
  const visible = orders.filter((order) => !isArchived(order) && !isOrderCancelled(order));
  const row = (order: Order, value: string | null) => {
    const day = deliveryDateToPickerValue(value) === null ? null : value;
    const state: DeliveryState = isOrderCompleted(order) ? 'completed' : day !== null && day < today ? 'overdue' : 'open';
    return { day, job: { orderId: order.id, number: order.number, customerName: names.get(order.customerId) ?? null, state } };
  };
  const rows = visible.filter((order) => !isOrderOnHold(order)).map((order) => row(order, order.deliveryDate));
  const installations = visible
    .filter((order) => order.completionKind !== 'delivered')
    .map((order) => {
      const { day, job } = row(order, order.installationOn);
      return { day, job: { ...job, time: order.installationTime, phone: phones.get(order.customerId) ?? null } };
    });
  // Montaj günü verilen iş takvimde zaten görünür.
  const scheduled = new Set(installations.filter(({ day }) => day !== null).map(({ job }) => job.orderId));
  return {
    byDay: groupByDay(rows, byState),
    undated: rows
      .filter(({ day, job }) => day === null && job.state === 'open' && !scheduled.has(job.orderId))
      .map((item) => item.job)
      .sort((a, b) => b.number - a.number),
    installationsByDay: groupByDay(installations, byTime),
  };
}

const rank = (job: DeliveryJob) => (job.state === 'completed' ? 1 : 0);
const byState = (a: DeliveryJob, b: DeliveryJob) => rank(a) - rank(b) || a.number - b.number;
const byTime = (a: InstallationRow, b: InstallationRow) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.number - b.number;

function groupByDay<T extends DeliveryJob>(
  rows: readonly { day: string | null; job: T }[],
  compare: (a: T, b: T) => number
): Record<string, T[]> {
  const days = new Set(rows.flatMap(({ day }) => (day === null ? [] : [day])));
  return Object.fromEntries(
    [...days].map((day) => [day, rows.filter((row) => row.day === day).map((row) => row.job).sort(compare)])
  );
}
