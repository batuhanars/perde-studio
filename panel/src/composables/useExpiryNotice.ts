import { daysLeft } from '@/lib/account'
import type { AccountStatus, AccountUsage } from '@/types/api'

const EXPIRY_WARNING_DAYS = 7

/** "Aboneliğiniz bitiyor" şeridinin koşulu: yalnız ücretli, süresi dolmamış hesapta. */
export function useExpiryNotice(
  status: MaybeRefOrGetter<AccountStatus | null>,
  usage: MaybeRefOrGetter<AccountUsage | null>,
) {
  const paid = computed(() => {
    const current = toValue(usage)
    return current !== null && current.status === 'active' && current.planCode !== 'trial'
  })
  const days = computed(() => {
    const current = toValue(status)
    return current ? daysLeft(current) : 0
  })
  // Süresiz pilot hesap (2099) doğal olarak eşiğin dışında kalır.
  const expiring = computed(
    () => paid.value && days.value >= 0 && days.value <= EXPIRY_WARNING_DAYS,
  )
  return { paid, days, expiring }
}
