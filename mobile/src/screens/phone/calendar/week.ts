import { addDays } from '../../../store/calendarStore';
import { monthName } from '../today/todayText';

export const WEEKDAY_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

/** Günün haftasının pazartesisi. */
export function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

export function weekDays(day: string): string[] {
  const monday = mondayOf(day);
  return WEEKDAY_SHORT.map((_, index) => addDays(monday, index));
}

/** İki günün haftaları arasındaki fark (sonraki hafta 1). */
export function weeksBetween(from: string, to: string): number {
  return Math.round((Date.parse(mondayOf(to)) - Date.parse(mondayOf(from))) / (7 * 86_400_000));
}

/** `11 - 17 Ocak`, ay değişiyorsa `28 Aralık - 3 Ocak`. */
export function weekTitle(day: string): string {
  const days = weekDays(day);
  const [first, last] = [days[0], days[6]];
  const from = Number(first.slice(8));
  const start = first.slice(5, 7) === last.slice(5, 7) ? String(from) : `${from} ${monthName(first)}`;
  return `${start} - ${Number(last.slice(8))} ${monthName(last)}`;
}
