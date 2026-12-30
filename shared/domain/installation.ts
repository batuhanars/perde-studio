import { ENTRY_TITLE_MAX } from './calendarEntry';
import { isArchived } from './customer';
import { hasJobContent } from './jobPage';
import { formatOrderDate, formatOrderNumber, isOrderCancelled, isOrderCompleted, orderBadge, type Order } from './order';
import { formatDeliveryDate } from './orderSummary';
import { notInShopCount, orderSupplyCounts } from './supplyStatus';

/**
 * İş özetindeki montaj bölümünün hâli (MONTAJ_VE_TAMAMLANDI §5); tablet, telefon ve panel aynı fonksiyonu kullanır.
 * `ready` = tarih yok, ürünlerin hepsi mağazada · `unplanned` = tarih yok, ürünler tam değil · `scheduled` = gün
 * gelmedi · `due` = gün geldi ya da geçti · `completed` · `readonly` = yazılamaz, yalnız montaj günü gösterilir ·
 * `none` = bölüm çizilmez.
 */
export type InstallationState = 'ready' | 'unplanned' | 'scheduled' | 'due' | 'completed' | 'readonly' | 'none';

export interface InstallationSection {
  state: InstallationState;
  /** Yazma düğmeleri çizilir mi: hesap yazabiliyor, iş ve müşterisi arşivde değil, iş iptal değil. */
  writable: boolean;
}

/** `customerArchived`: onaylamadaki kuralın aynısı (`canCompleteJob`); arşivdeki müşterinin işi tamamlanamaz. */
export function installationSection(order: Order, today: string, canWrite: boolean, customerArchived: boolean): InstallationSection {
  const writable = canWrite && !customerArchived && !isArchived(order) && !isOrderCancelled(order);
  return { state: installationState(order, today, writable), writable };
}

function installationState(order: Order, today: string, writable: boolean): InstallationState {
  if (isOrderCompleted(order)) return 'completed';
  if (!writable) return order.installationOn === null || isOrderCancelled(order) ? 'none' : 'readonly';
  if (order.installationOn !== null) return order.installationOn <= today ? 'due' : 'scheduled';
  if (!hasJobContent(order)) return 'none';
  const counts = orderSupplyCounts(order);
  return counts.total > 0 && notInShopCount(counts) === 0 ? 'ready' : 'unplanned';
}

/** "04.01.2027 · 14:00"; saat yoksa yalnız gün (TM1: bütün ekranlar aynı biçim). Teklif, föy ve sözleşmeye girmez. */
export function installationDayText(order: Pick<Order, 'installationOn' | 'installationTime'>): string {
  const day = formatDeliveryDate(order.installationOn);
  return order.installationOn === null || order.installationTime === null ? day : `${day} · ${order.installationTime}`;
}

/** Takvimden montaj eklerken kullanılan metinler (TM1 §2). */
export const INSTALLATION_ENTRY_TEXT = {
  job: 'İş',
  noOpenJob: 'Bu müşterinin açık işi yok.',
  addAsOther: 'Diğer Olarak Ekle',
  willReplace: 'Kaydedince montaj günü değişir.',
} as const;

/** Açık işi olmayan müşteri için "Diğer" kaydının hazır başlığı. */
export function installationOtherTitle(customerName: string): string {
  return `Montaj, ${customerName}`.slice(0, ENTRY_TITLE_MAX);
}

export interface InstallationJob {
  orderId: string;
  /** "İş #18 · 21.12.2026 · Onaylandı" */
  label: string;
  /** İşte montaj günü varsa "Montaj: …" (kaydedince değişir). */
  current: string | null;
  /** İşin kayıtlı montaj saati. */
  time: string | null;
}

/**
 * Takvimden montajda saat alanı: kullanıcı saate dokunmadıysa seçili işin saati gelir, dokunduysa yazdığı kalır.
 * Boş bırakılan alan işin saatini sessizce silmesin.
 */
export function installationEntryTime(
  own: string | null,
  touched: boolean,
  job: Pick<InstallationJob, 'time'> | null
): string | null {
  return touched ? own : (job?.time ?? null);
}

/** Müşterinin takvimden montaj yazılabilecek işleri, yeniden eskiye: iş özetinde montaj girilebilen ve bitmemiş. */
export function installationJobs(
  orders: readonly Order[],
  customer: { id: string; archivedAt: string | null },
  today: string
): InstallationJob[] {
  return orders
    .filter(
      (order) =>
        order.customerId === customer.id &&
        !isOrderCompleted(order) &&
        installationSection(order, today, true, isArchived(customer)).writable
    )
    .sort((a, b) => b.number - a.number)
    .map((order) => ({
      orderId: order.id,
      label: `İş ${formatOrderNumber(order.number)} · ${formatOrderDate(order.orderDate)} · ${orderBadge(order).label}`,
      current: order.installationOn === null ? null : `Montaj: ${installationDayText(order)}`,
      time: order.installationTime,
    }));
}

/** "Montaj yapıldı mı?" bekleyen işler: günü gelmiş, bitmemiş, iptal değil, işi ve müşterisi arşivde değil; eski gün üstte. */
export function pendingInstallations(
  orders: readonly Order[],
  customers: readonly { id: string; archivedAt: string | null }[],
  today: string
): Order[] {
  const archivedCustomers = new Set(customers.filter(isArchived).map((customer) => customer.id));
  return orders
    .filter(
      (order) =>
        !isArchived(order) &&
        !archivedCustomers.has(order.customerId) &&
        !isOrderCancelled(order) &&
        !isOrderCompleted(order) &&
        order.installationOn !== null &&
        order.installationOn <= today
    )
    .sort((a, b) => (a.installationOn as string).localeCompare(b.installationOn as string) ||
        (a.installationTime ?? '99').localeCompare(b.installationTime ?? '99') ||
        a.number - b.number);
}
