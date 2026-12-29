const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Günün ayının adı. */
export const monthName = (day: string): string => MONTHS[Number(day.slice(5, 7)) - 1];

/** `2026-12-29` → `29 Aralık Salı` (`Intl`siz: Hermes'te güvenilmez). */
export function dayTitle(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${WEEKDAYS[date.getUTCDay()]}`;
}

/** Teslim satırının gün kutusu: sayı ve altındaki söz; bugün teslimde tek söz. */
export function dayBox(daysLeft: number): { value: string; unit: string | null } {
  if (daysLeft === 0) return { value: 'Bugün', unit: null };
  return { value: String(Math.abs(daysLeft)), unit: daysLeft < 0 ? 'gün geçti' : 'gün' };
}
