import { parseCalendarEntries, type CalendarEntry } from '@shared/domain/calendarEntry';
import { getClient } from './client';
import { RemoteFailure, toRemoteFailure } from './errors';

/** Takvim okuma (`calendar_list`, en çok 62 gün). Yazma yok. Hata yalnız `RemoteFailure`. */

export const CALENDAR_TIMEOUT_MS = 8_000;

export async function listCalendar(from: string, to: string): Promise<CalendarEntry[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CALENDAR_TIMEOUT_MS);
  try {
    const { data, error } = await getClient().rpc('calendar_list', { p_from: from, p_to: to }).abortSignal(controller.signal);
    if (error) throw error;
    return parseCalendarEntries(data);
  } catch (error) {
    if (controller.signal.aborted) throw new RemoteFailure('network', 'timeout');
    throw toRemoteFailure(error);
  } finally {
    clearTimeout(timer);
  }
}
