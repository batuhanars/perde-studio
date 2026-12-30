import { daysBetween } from './accounting';
import { docLine } from './document';
import { isOrderCancelled, isOrderLockedOrCancelled, isOrderOnHold, isOrderOpen, type Order } from './order';
import type { OrderMoney, SummaryRow } from './orderSummary';
import { supplySizeText } from './supplierSheet';

/** Telefonun iş sayfasının saf kuralları (panelin sade görünümü ve telefon uygulaması). */

/** Sipariş onaylanabilir mi: açık, arşivsiz ve müşterisi arşivde değil. */
export function canCompleteJob(order: Order, customerArchived: boolean): boolean {
  return !isOrderLockedOrCancelled(order) && order.archivedAt === null && !customerArchived;
}

/** İşte ölçü ya da aksesuar var mı; boş işte telefonda onay düğmesi çizilmez. */
export function hasJobContent(order: Pick<Order, 'rooms' | 'items'>): boolean {
  return order.rooms.length > 0 || order.items.length > 0;
}

/** Teklif ve föyler içeriği olan her işte açılır (iptal hariç); sözleşme ayrıca onay ister. */
export function documentsAvailable(order: Pick<Order, 'rooms' | 'items' | 'cancelledAt'>): boolean {
  return !isOrderCancelled(order) && hasJobContent(order);
}

/** Ödenen pay çubuğu (0–100); tutar yoksa `null` (çubuk çizilmez). */
export function paidPercent({ grandTotal, remaining }: Pick<OrderMoney, 'grandTotal' | 'remaining'>): number | null {
  if (grandTotal <= 0) return null;
  return Math.min(100, Math.max(0, ((grandTotal - remaining) / grandTotal) * 100));
}

/** Teslime kalan gün (geçtiyse eksi); tarih yoksa ya da iş bitmiş, iptal ya da beklemede ise `null`. */
export function deliveryDaysLeft(order: Order, today: string): number | null {
  if (order.deliveryDate === null || !isOrderOpen(order) || isOrderOnHold(order)) return null;
  return daysBetween(today, order.deliveryDate);
}

/** Özet satırının ölçü metni, sipariş föyüyle aynı kaynaktan. */
export function productSizeText(order: Pick<Order, 'rooms'>): (row: SummaryRow) => string {
  const layers = new Map(
    order.rooms.flatMap((room) =>
      room.windows.flatMap((win) => win.productLayers.map((layer) => [layer.id, { layer, win }] as const))
    )
  );
  return (row) => {
    const found = layers.get(row.layerId);
    return found ? supplySizeText(docLine(found.layer, row, found.win)) : '—';
  };
}
