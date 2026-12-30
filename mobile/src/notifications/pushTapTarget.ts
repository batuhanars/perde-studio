import { reminderTapRoute } from './reminderTapTarget';

/** Anlık bildirime dokunma kararı: saf. Veriyi sunucu işlevi yazar (`functions/push/fcm.ts`). */

export interface PushData {
  id: string | null;
  kind: string;
  orderId: string | null;
  refId: string | null;
  refDate: string | null;
}

export const NOTIFICATIONS_ROUTE = '/notifications';
const ORDER_KINDS = ['delivery_due', 'items_missing', 'delivery_overdue', 'installation_due'];
const CALENDAR_KINDS = ['appointment_soon', 'agenda_today'];

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** Anlık bildirim verisi değilse (yerel hatırlatma) `null`. */
export function pushDataFrom(data: unknown): PushData | null {
  if (typeof data !== 'object' || data === null) return null;
  const row = data as Record<string, unknown>;
  const kind = text(row.kind);
  if (kind === null) return null;
  return { id: text(row.id), kind, orderId: text(row.orderId), refId: text(row.refId), refDate: text(row.refDate) };
}

export function pushTapRoute(orders: readonly { id: string; archivedAt: string | null }[], data: PushData): string {
  // Montaj hatırlatması da `appointment_soon`dur ama işi vardır: iş açılır (TM1).
  if (ORDER_KINDS.includes(data.kind) || (data.kind === 'appointment_soon' && data.orderId !== null)) return reminderTapRoute(orders, { orderId: data.orderId }) ?? NOTIFICATIONS_ROUTE;
  if (CALENDAR_KINDS.includes(data.kind) && /^\d{4}-\d{2}-\d{2}$/.test(data.refDate ?? '')) {
    const entry = data.kind === 'appointment_soon' && /^[\w-]+$/.test(data.refId ?? '') ? `&entry=${data.refId}` : '';
    return `/calendar?day=${data.refDate}${entry}`;
  }
  return NOTIFICATIONS_ROUTE;
}
