import type { AdminCompanyRow } from '@/types/api'
import type { CompanyUsage } from '@/types/followup'
import { daysBetween, istanbulToday } from './dates'

/** Bu kadar gündür girmeyen firma takip listesine düşer. */
export const IDLE_DAYS = 7

/** An → İstanbul takvimine göre kaç gün önce; hiç yoksa `null`. */
export function daysSince(at: string | null | undefined, today: string): number | null {
  return at ? Math.max(0, daysBetween(istanbulToday(new Date(at)), today)) : null
}

export type FollowupReason = 'never_used' | 'idle' | 'no_order'

export interface FollowupCompany {
  company: AdminCompanyRow
  reason: FollowupReason
  /** Son kullanımdan (hiç girmediyse kayıttan) beri geçen gün. */
  days: number
}

/**
 * Aranması gereken firmalar: hiç girmeyen, 7 gündür girmeyen, girip sipariş açmayan. Uzun süredir ses çıkmayan üstte.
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
