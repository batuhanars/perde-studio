import {
  parseCalendarEntries,
  type CalendarEntry,
  type CalendarEntryInput,
} from '@shared/domain/calendarEntry'
import { toApiError } from '@/lib/errors'
import { mockCalendar } from '@/lib/mocks/calendar'
import { getSupabase } from '@/lib/supabase'

/** Takvim RPC'leri; `api.calendar` olarak `api.ts`'ten açılır. */
async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  try {
    const { data, error } = await getSupabase().rpc(name, args)
    if (error) throw error
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

const realCalendar: typeof mockCalendar = {
  async list(from: string, to: string): Promise<CalendarEntry[]> {
    return parseCalendarEntries(await rpc('calendar_list', { p_from: from, p_to: to }))
  },
  /** Ekler ya da düzenler; kimliği panel üretir, tekrar gönderim ikinci kayıt açmaz. */
  async save(id: string, input: CalendarEntryInput): Promise<void> {
    await rpc('calendar_save', {
      p_id: id,
      p_kind: input.kind,
      p_day: input.day,
      p_time: input.time,
      p_customer: input.customerId,
      p_brand: input.brandId,
      p_title: input.title,
      p_note: input.note,
    })
  },
  async setDone(id: string, done: boolean): Promise<void> {
    await rpc('calendar_set_done', { p_id: id, p_done: done })
  },
  async remove(id: string): Promise<void> {
    await rpc('calendar_delete', { p_id: id })
  },
}

export const calendarApi = import.meta.env.VITE_USE_MOCKS === 'true' ? mockCalendar : realCalendar
