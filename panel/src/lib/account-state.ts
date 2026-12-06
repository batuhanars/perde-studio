import type { AccountState, AccountUsage, UsagePlanCode } from '@/types/api'
import { addDays, istanbulToday } from '@/lib/dates'

/** Tolerans: bitişten sonra tam kullanımın sürdüğü gün sayısı (sunucuyla aynı). */
const GRACE_DAYS = 7

/** Sunucudaki `app.account_state()` ile aynı kural (mock katmanı kullanır). */
export function accountState(endsOn: string, today: string = istanbulToday()): AccountState {
  if (today <= endsOn) return 'active'
  if (today <= addDays(endsOn, GRACE_DAYS)) return 'grace'
  return 'read_only'
}

/** Mock kullanım satırı: durum ve salt okunur günü bitişten türer, salt okunurda plan `expired`. */
export function buildUsage(
  planCode: UsagePlanCode,
  ordersCreated: number,
  endsOn: string,
  today: string = istanbulToday(),
): AccountUsage {
  const status = accountState(endsOn, today)
  return {
    planCode: status === 'read_only' ? 'expired' : planCode,
    ordersCreated,
    subscriptionEndsOn: endsOn,
    status,
    readOnlyFrom: addDays(endsOn, GRACE_DAYS + 1),
  }
}
