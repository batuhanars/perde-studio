const DAY_MS = 86_400_000

/** Bugünün İstanbul takvim günü (YYYY-MM-DD), sunucudaki abonelik günüyle aynı kural. */
export function istanbulToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** YYYY-MM-DD + gün (takvim günü aritmetiği, saat dilimi etkisiz). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Süre ekleme kuralı (sunucuyla aynı): max(mevcut_bitiş, bugün − 1) + gün. */
export function extendedEndsOn(endsOn: string, days: number, today: string = istanbulToday()) {
  const floor = addDays(today, -1)
  return addDays(endsOn > floor ? endsOn : floor, days)
}

/** İki takvim günü (YYYY-MM-DD) arasındaki gün farkı; `to` geçmişteyse eksi. */
export function daysBetween(from: string, to: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / DAY_MS)
}
