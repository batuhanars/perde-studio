import {
  normalizeCalendarEntry,
  type CalendarEntry,
  type CalendarEntryInput,
} from '@shared/domain/calendarEntry'
import { addDays, istanbulToday } from '@/lib/dates'
import { ApiError } from '@/lib/errors'
import { delay } from './delay'

/** Mock modu için takvim: `calendar_*` RPC'lerinin bellek içi karşılığı (sayfa yenilenince sıfırlanır). */
const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const AYSE = id(1)
const MEHMET = id(2)
const BRAND = id(40)

function seed(n: number, inDays: number, patch: Partial<CalendarEntry>): CalendarEntry {
  return {
    id: id(9000 + n),
    kind: 'other',
    day: addDays(istanbulToday(), inDays),
    time: null,
    customerId: null,
    brandId: null,
    title: null,
    note: null,
    doneAt: null,
    ...patch,
  }
}

let entries: CalendarEntry[] = [
  seed(1, 1, { kind: 'measure', time: '10:30', customerId: AYSE, note: 'Kapıcıya haber ver' }),
  seed(2, 1, { kind: 'measure', time: '14:00', customerId: MEHMET }),
  seed(3, 1, { kind: 'install', time: '16:30', customerId: AYSE }),
  seed(4, 1, { kind: 'arrival', brandId: BRAND, title: '4 top tül' }),
  seed(5, 1, { title: 'Kumaşçı uğrayacak', time: '09:00' }),
  seed(6, -2, {
    kind: 'measure',
    time: '11:00',
    customerId: MEHMET,
    doneAt: `${istanbulToday()}T08:00:00Z`,
  }),
  seed(7, 0, { kind: 'install', time: '15:00', customerId: MEHMET }),
]

function find(entryId: string): CalendarEntry {
  const entry = entries.find((e) => e.id === entryId)
  if (!entry) throw new ApiError('not_found')
  return entry
}

export const mockCalendar = {
  async list(from: string, to: string): Promise<CalendarEntry[]> {
    await delay(200)
    return entries.filter((e) => e.day >= from && e.day <= to)
  },
  async save(entryId: string, input: CalendarEntryInput): Promise<void> {
    await delay(300)
    const clean = normalizeCalendarEntry(input)
    if (!clean) throw new ApiError('invalid_input')
    const doneAt = entries.find((e) => e.id === entryId)?.doneAt ?? null
    entries = [...entries.filter((e) => e.id !== entryId), { ...clean, id: entryId, doneAt }]
  },
  async setDone(entryId: string, done: boolean): Promise<void> {
    await delay(200)
    const entry = { ...find(entryId), doneAt: done ? new Date().toISOString() : null }
    entries = entries.map((e) => (e.id === entryId ? entry : e))
  },
  async remove(entryId: string): Promise<void> {
    await delay(200)
    entries = entries.filter((e) => e.id !== entryId)
  },
}
