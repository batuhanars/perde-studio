import dayjs from 'dayjs'
import 'dayjs/locale/tr'

dayjs.locale('tr')

export function formatCurrency(amount: number, currency = 'TRY'): string {
  const locale = currency === 'USD' ? 'en-US' : currency === 'EUR' ? 'de-DE' : 'tr-TR'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('tr-TR').format(value)
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  return dayjs(dateStr).format('DD MMM YYYY')
}

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  return dayjs(dateStr).format('DD.MM.YYYY')
}

/** Ad soyaddan en çok iki baş harf, Türkçe büyük harfle (i → İ). */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const picked = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]]
  return picked.map((w) => Array.from(w)[0].toLocaleUpperCase('tr-TR')).join('')
}

/** Tutar, her zaman iki ondalıkla: ₺9.990,00 (ödeme ekranları). */
export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/** Boşluksuz IBAN'ı dörderli gruplar: TR33 0006 1005 … */
export function formatIban(iban: string): string {
  return (
    iban
      .replace(/\s+/g, '')
      .match(/.{1,4}/g)
      ?.join(' ') ?? ''
  )
}

/** Tarih ve saat: 06.12.2026 14:30 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return dayjs(value).format('DD.MM.YYYY HH:mm')
}

/** Gelen kutusu zamanı: bugünse saat, dünse "Dün", bu yılsa gün ve ay, daha eskiyse tarih. */
export function formatMessageTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = dayjs(value)
  const now = dayjs()
  if (date.isSame(now, 'day')) return date.format('HH:mm')
  if (date.isSame(now.subtract(1, 'day'), 'day')) return 'Dün'
  return date.format(date.isSame(now, 'year') ? 'D MMM' : 'DD.MM.YYYY')
}
