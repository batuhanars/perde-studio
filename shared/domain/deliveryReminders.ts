import type { Customer } from './customer';
import { isArchived } from './customer';
import { isOrderCancelled, isOrderCompleted, isOrderOnHold, type Order } from './order';
import { deliveryDateToPickerValue } from './orderSummary';
import { notInShopDetail, orderSupplyCounts } from './supplyStatus';

/**
 * Teslim bildirimi çekirdeği (Teslim Revize AK, AK3): saf, `expo-notifications`tan habersiz. Zamanlayıcı
 * (`notifications/reminderScheduler.ts`) bu listeyi işletim sistemine kurar.
 */

/** Tek seferde kurulan en çok bildirim (Android'in zamanlanmış bildirim sınırı için pay). En erken olanlar kalır. */
export const MAX_REMINDERS = 200;

/** Bildirim saati, yerel (09:00). Sabit; ayar değil. */
export const REMINDER_HOUR = 9;

export interface DeliveryReminder {
  orderId: string;
  /** Bildirim anı (yerel 09:00). */
  at: Date;
  title: string;
  body: string;
}

/** Ayar değeri geçerli mi: boş (`null`) ya da `>= 0` tam sayı. */
export function isValidReminderDays(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value >= 0;
}

/**
 * Bildirimlerin tek listesi, en erken önce, en çok `MAX_REMINDERS`.
 *
 * Atlanır: `daysBefore` boş (ayar yok), arşivli, iptal, tamamlanmış ya da bekleyen sipariş (sunucuyla aynı), teslim tarihi boş ya da bozuk, hiç satırı olmayan sipariş
 * (`total === 0`), bildirim anı `now` ya da öncesi (gecikme bildirimi ve geriye dönük telafi yok).
 *
 * `at` = teslim gününden `daysBefore` gün önce, yerel 09:00. Gün kaydırma yerel `Date` bileşenleriyle yapılır
 * (UTC'ye çevrilmez), böylece saat dilimi ve yaz saati günü kaydırmaz.
 */
export function buildDeliveryReminders(
  orders: readonly Order[],
  customers: readonly Pick<Customer, 'id' | 'name'>[],
  daysBefore: number | null,
  now: Date
): DeliveryReminder[] {
  if (!isValidReminderDays(daysBefore)) return [];
  const reminders: DeliveryReminder[] = [];
  for (const order of orders) {
    if (isArchived(order) || isOrderCancelled(order) || isOrderCompleted(order) || isOrderOnHold(order)) continue;
    const delivery = deliveryDateToPickerValue(order.deliveryDate);
    if (delivery === null) continue;
    const counts = orderSupplyCounts(order);
    if (counts.total === 0) continue;
    const at = new Date(delivery.getFullYear(), delivery.getMonth(), delivery.getDate() - daysBefore, REMINDER_HOUR, 0, 0, 0);
    if (at.getTime() <= now.getTime()) continue;
    const name = customers.find((customer) => customer.id === order.customerId)?.name ?? `İş #${order.number}`;
    reminders.push({
      orderId: order.id,
      at,
      title: daysBefore === 0 ? `${name}, teslim bugün` : `${name}, teslime ${daysBefore} gün kaldı`,
      body: notInShopDetail(counts),
    });
  }
  reminders.sort((a, b) => a.at.getTime() - b.at.getTime());
  return reminders.slice(0, MAX_REMINDERS);
}
