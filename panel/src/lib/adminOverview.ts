import type { AdminCompanyRow, AdminPaymentNotice } from '@/types/api'
import { daysBetween, istanbulToday } from './dates'
import { turkeyProvinces } from './turkeyProvinces'

/** Yönetici Genel Bakış ekranının saf hesapları; veri `admin_companies` ve `admin_payment_notices` listelerinden gelir. */

/** Bitişe bu kadar gün kala firma "bitişi yaklaşan" sayılır. */
export const ENDING_SOON_DAYS = 14
/** Süresi biteli bundan uzun olan firma "bitişi yaklaşan" listesinden düşer. */
export const ENDED_VISIBLE_DAYS = 30

export interface CompanyCounts {
  total: number
  trial: number
  /** Aylık ve yıllık paket. */
  paying: number
  unlimited: number
  /** Tolerans ve salt okunur. */
  ended: number
}

export function companyCounts(companies: readonly AdminCompanyRow[]): CompanyCounts {
  const active = companies.filter((c) => c.status === 'active')
  return {
    total: companies.length,
    trial: active.filter((c) => c.planCode === 'trial').length,
    paying: active.filter((c) => c.planCode === 'monthly' || c.planCode === 'yearly').length,
    unlimited: active.filter((c) => c.planCode === 'paid').length,
    ended: companies.length - active.length,
  }
}

/** Bitişi yaklaşanlar ve yakın zamanda bitenler, bitiş gününe göre. */
export function endingSoon(companies: readonly AdminCompanyRow[], today: string) {
  return companies
    .filter((c) => {
      const left = daysBetween(today, c.subscriptionEndsOn)
      return left <= ENDING_SOON_DAYS && left >= -ENDED_VISIBLE_DAYS
    })
    .sort((a, b) => a.subscriptionEndsOn.localeCompare(b.subscriptionEndsOn))
}

/** Bu ay (İstanbul takvimi) onaylanan ödemeler. */
export function approvedInMonth(notices: readonly AdminPaymentNotice[], today: string) {
  const month = today.slice(0, 7)
  const approved = notices.filter(
    (n) =>
      n.status === 'approved' &&
      n.decidedAt !== null &&
      istanbulToday(new Date(n.decidedAt)).slice(0, 7) === month,
  )
  return { count: approved.length, amount: approved.reduce((sum, n) => sum + n.amountTry, 0) }
}

/** Şehir firma ayarında serbest metin: yazım farkı (büyük harf, şapka, boşluk) eşleşmeyi bozmasın. */
const provinceKey = (name: string) => name.trim().toLocaleLowerCase('tr').replaceAll('â', 'a')
const plateByName = new Map(turkeyProvinces.map((p) => [provinceKey(p.name), p.plate]))

export interface ProvinceGroup {
  plate: number
  name: string
  companies: AdminCompanyRow[]
}

/** İllere göre firmalar (çoktan aza) ve ili bilinmeyenler. */
export function groupByProvince(companies: readonly AdminCompanyRow[]) {
  const plateOf = (c: AdminCompanyRow) => plateByName.get(provinceKey(c.city ?? ''))
  const groups: ProvinceGroup[] = turkeyProvinces
    .map((p) => ({
      plate: p.plate,
      name: p.name,
      companies: companies.filter((c) => plateOf(c) === p.plate),
    }))
    .filter((g) => g.companies.length > 0)
    .sort((a, b) => b.companies.length - a.companies.length || a.name.localeCompare(b.name, 'tr'))
  return { groups, unknown: companies.filter((c) => plateOf(c) === undefined) }
}
