import type { AdminCompanyRow } from '@/types/api'
import type { CompanyUsage } from '@/types/followup'
import { daysBetween, istanbulToday } from './dates'

/** Bu kadar gündür girmeyen firma takip listesine düşer. */
export const IDLE_DAYS = 3
/** Bu kadar gündür girmeyen firma "Sessiz" sayılır; haftalık sayılar da aynı süreye bakar. */
export const QUIET_DAYS = 7

/** An → İstanbul takvimine göre kaç gün önce; hiç yoksa `null`. */
export function daysSince(at: string | null | undefined, today: string): number | null {
  return at ? Math.max(0, daysBetween(istanbulToday(new Date(at)), today)) : null
}

/** Yönetici Genel Bakış'taki sıra. */
export const ACTIVITY_STATES = ['using', 'trying', 'not_started', 'quiet'] as const
export type ActivityState = (typeof ACTIVITY_STATES)[number]

/**
 * Firmanın kullanım durumu. Sessiz: 7 gündür girmiyor (her şeyden önce gelir). Başlamadı: hiç sipariş açmadı.
 * Kullanıyor: kaydolduğu günden sonra da sipariş açtı. Deniyor: siparişi yalnız kayıt günü açtı.
 */
export function activityOf(
  company: AdminCompanyRow,
  usage: CompanyUsage | undefined,
  today: string,
): ActivityState {
  const age = daysSince(company.createdAt, today) ?? 0
  if ((daysSince(usage?.lastUsedAt, today) ?? age) >= QUIET_DAYS) return 'quiet'
  if (company.ordersCreated === 0) return 'not_started'
  const lastOrder = daysSince(usage?.lastOrderAt, today)
  return lastOrder !== null && lastOrder < age ? 'using' : 'trying'
}

/** Son 7 günde sipariş açan ve yalnız giren (sipariş açmayan) firma sayısı. */
export function weeklyUse(
  companies: readonly AdminCompanyRow[],
  usage: ReadonlyMap<string, CompanyUsage>,
  today: string,
) {
  const inWeek = (at: string | null | undefined) =>
    (daysSince(at, today) ?? QUIET_DAYS) < QUIET_DAYS
  const ordered = companies.filter((c) => inWeek(usage.get(c.id)?.lastOrderAt))
  const signedIn = companies.filter((c) => inWeek(usage.get(c.id)?.lastUsedAt))
  return {
    ordered: ordered.length,
    onlySignedIn: signedIn.filter((c) => !ordered.includes(c)).length,
  }
}

export type FollowupReason = 'never_used' | 'idle' | 'no_order'

export interface FollowupCompany {
  company: AdminCompanyRow
  reason: FollowupReason
  /** Son kullanımdan (hiç girmediyse kayıttan) beri geçen gün. */
  days: number
}

/**
 * Aranması gereken firmalar: hiç girmeyen, 3 gündür girmeyen, girip sipariş açmayan. Uzun süredir ses çıkmayan üstte.
 * Bugün kaydolan firmaya bir gün tanınır; süresi bitip salt okunura düşen ve süresiz firma listede yer almaz.
 */
export function followups(
  companies: readonly AdminCompanyRow[],
  usage: ReadonlyMap<string, CompanyUsage>,
  today: string,
): FollowupCompany[] {
  return companies
    .flatMap((company): FollowupCompany[] => {
      if (company.status === 'read_only' || company.planCode === 'paid') return []
      const age = daysSince(company.createdAt, today) ?? 0
      if (age < 1) return []
      const idle = daysSince(usage.get(company.id)?.lastUsedAt, today)
      if (idle === null) return [{ company, reason: 'never_used', days: age }]
      if (idle >= IDLE_DAYS) return [{ company, reason: 'idle', days: idle }]
      return company.ordersCreated === 0 ? [{ company, reason: 'no_order', days: idle }] : []
    })
    .sort((a, b) => b.days - a.days)
}
