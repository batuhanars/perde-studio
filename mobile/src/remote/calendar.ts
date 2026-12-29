import { parseCalendarEntries, type CalendarEntry, type CalendarEntryInput } from '@shared/domain/calendarEntry';
import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';

/** Takvim RPC'leri (`calendar_list` en çok 62 gün). Okuma hatası `RemoteFailure`; yazma sonucu kod olarak döner. */

export const CALENDAR_TIMEOUT_MS = 8_000;

/** `forbidden` = PY403 (yetki ya da abonelik), `not_found` = PY404 (kayıt ya da müşteri sunucuda yok). */
export type CalendarWriteError = 'network' | 'forbidden' | 'not_found' | 'unknown';

async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CALENDAR_TIMEOUT_MS);
  try {
    const { data, error } = await getClient().rpc(name, args).abortSignal(controller.signal);
    if (error) throw error;
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function listCalendar(from: string, to: string): Promise<CalendarEntry[]> {
  try {
    return parseCalendarEntries(await rpc('calendar_list', { p_from: from, p_to: to }));
  } catch (error) {
    throw toRemoteFailure(error);
  }
}

async function write(name: string, args: Record<string, unknown>): Promise<CalendarWriteError | null> {
  try {
    await rpc(name, args);
    return null;
  } catch (error) {
    const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
    if (code === 'PY403') return 'forbidden';
    if (code === 'PY404') return 'not_found';
    return toRemoteFailure(error).kind === 'network' ? 'network' : 'unknown';
  }
}

/** Ekler ya da düzenler; kimliği telefon üretir, tekrar gönderim ikinci kayıt açmaz. */
export function saveCalendarEntry(id: string, input: CalendarEntryInput): Promise<CalendarWriteError | null> {
  return write('calendar_save', {
    p_id: id,
    p_kind: input.kind,
    p_day: input.day,
    p_time: input.time,
    p_customer: input.customerId,
    p_brand: input.brandId,
    p_title: input.title,
    p_note: input.note,
  });
}

export function setCalendarEntryDone(id: string, done: boolean): Promise<CalendarWriteError | null> {
  return write('calendar_set_done', { p_id: id, p_done: done });
}

export function deleteCalendarEntry(id: string): Promise<CalendarWriteError | null> {
  return write('calendar_delete', { p_id: id });
}
