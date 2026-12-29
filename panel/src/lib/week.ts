import { addDays } from '@/lib/dates'

/** Takvim günleri `YYYY-MM-DD`; hafta pazartesi başlar. */
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('tr-TR', { ...options, timeZone: 'UTC' })
  return (day: string) => formatter.format(new Date(`${day}T00:00:00Z`))
}

/** `29 Aralık Salı`. */
export const dayTitle = format({ day: 'numeric', month: 'long', weekday: 'long' })
export const weekdayShort = format({ weekday: 'short' })
const monthName = format({ month: 'long' })

/** Gerçek bir gün mü (`2026-02-30` değil). */
export function isDayKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

export function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
}

export function weekDays(day: string): string[] {
  const monday = mondayOf(day)
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

/** `11 - 17 Ocak`, ay değişiyorsa `28 Aralık - 3 Ocak`. */
export function weekTitle(day: string): string {
  const days = weekDays(day)
  const [first, last] = [days[0]!, days[6]!]
  const from = Number(first.slice(8))
  const start = first.slice(5, 7) === last.slice(5, 7) ? from : `${from} ${monthName(first)}`
  return `${start} - ${Number(last.slice(8))} ${monthName(last)}`
}
