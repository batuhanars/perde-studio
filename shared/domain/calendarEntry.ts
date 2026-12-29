/**
 * Takvim kaydı (WEB_TAKVIM_CONTRACT §1-2): elle girilen randevu, ürün gelişi ve diğer. Kurallar sunucudaki
 * `calendar_save` ile aynı; teslim ve sipariş tarihleri burada YOK, onlar işten gelir (`deliveryCalendar.ts`).
 */
export type CalendarEntryKind = 'measure' | 'install' | 'arrival' | 'other';
export const CALENDAR_ENTRY_KINDS: readonly CalendarEntryKind[] = ['measure', 'install', 'arrival', 'other'];

export const CALENDAR_ENTRY_KIND_LABELS: Record<CalendarEntryKind, string> = {
  measure: 'Ölçü',
  install: 'Montaj',
  arrival: 'Ürün gelecek',
  other: 'Diğer',
};

export const ENTRY_TITLE_MAX = 120;
export const ENTRY_NOTE_MAX = 1000;

export interface CalendarEntry {
  id: string;
  kind: CalendarEntryKind;
  /** `YYYY-MM-DD` */
  day: string;
  /** `HH:MM`; `null` = saat belirtilmedi. */
  time: string | null;
  customerId: string | null;
  brandId: string | null;
  title: string | null;
  note: string | null;
  doneAt: string | null;
}

export type CalendarEntryInput = Omit<CalendarEntry, 'id' | 'doneAt'>;

export function isAppointment(kind: CalendarEntryKind): boolean {
  return kind === 'measure' || kind === 'install';
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MIN_DAY = '2020-01-01';
const MAX_DAY = '2100-12-31';

/** Form → kaydedilecek değer. Türe ait olmayan alan boşalır; eksik ya da geçersizse `null` (Kaydet pasif). */
export function normalizeCalendarEntry(input: CalendarEntryInput): CalendarEntryInput | null {
  const { kind, day } = input;
  const time = input.time?.trim() || null;
  const customerId = isAppointment(kind) ? input.customerId : null;
  const brandId = kind === 'arrival' ? input.brandId : null;
  const title = isAppointment(kind) ? null : input.title?.replace(/\s+/g, ' ').trim() || null;
  const note = input.note?.trim() || null;
  if (!DAY.test(day) || day < MIN_DAY || day > MAX_DAY) return null;
  if (time !== null && !TIME.test(time)) return null;
  if (isAppointment(kind) && customerId === null) return null;
  if (kind === 'arrival' && brandId === null && title === null) return null;
  if (kind === 'other' && title === null) return null;
  if ((title?.length ?? 0) > ENTRY_TITLE_MAX || (note?.length ?? 0) > ENTRY_NOTE_MAX) return null;
  return { kind, day, time, customerId, brandId, title, note };
}

type Row = Record<string, unknown>;
const strOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

/** `calendar_list` yanıtı → kayıtlar. */
export function parseCalendarEntries(data: unknown): CalendarEntry[] {
  return (Array.isArray(data) ? (data as Row[]) : []).map((row) => ({
    id: String(row.id),
    kind: String(row.kind) as CalendarEntryKind,
    day: String(row.day),
    time: strOrNull(row.time),
    customerId: strOrNull(row.customer_id),
    brandId: strOrNull(row.brand_id),
    title: strOrNull(row.title),
    note: strOrNull(row.note),
    doneAt: strOrNull(row.done_at),
  }));
}

/** Gün → kayıtlar: önce saati olanlar (saat sırasıyla), saatsizler sonda. */
export function entriesByDay(entries: readonly CalendarEntry[]): Record<string, CalendarEntry[]> {
  const days = [...new Set(entries.map((entry) => entry.day))];
  return Object.fromEntries(
    days.map((day) => [
      day,
      entries.filter((entry) => entry.day === day).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99')),
    ])
  );
}

/** Kaydın kime ya da neye ait olduğu: müşteri; yoksa marka ve başlık. */
export function calendarEntrySubject(
  entry: Pick<CalendarEntry, 'title'>,
  customerName: string | undefined,
  brandName: string | undefined
): string {
  return customerName ?? ([brandName, entry.title].filter(Boolean).join(', ') || '—');
}
