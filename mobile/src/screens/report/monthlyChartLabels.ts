// Ay adları sabit: `Intl` ay adı biçimi Hermes'te her çizimde yavaş.
const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Tutarı olan ay görünmez kalmasın diye en küçük çubuk boyu (%). */
const MIN_VISIBLE_PERCENT = 2;

function monthName(month: string): string {
  return MONTH_NAMES[parseInt(month.slice(5, 7), 10) - 1];
}

/** `2026-12` → `Ara`. */
export function monthLabel(month: string): string {
  return monthName(month).slice(0, 3);
}

/** `2026-12` → `Aralık 2026`. */
export function monthTitle(month: string): string {
  return `${monthName(month)} ${month.slice(0, 4)}`;
}

/** Çubuk boyu, en yüksek tutara oran (%); tutar yoksa 0. */
export function barPercent(amount: number, max: number): number {
  if (amount <= 0 || max <= 0) return 0;
  return Math.max(MIN_VISIBLE_PERCENT, (amount / max) * 100);
}
