import type { AccountState, PaymentNotice, UsagePlanCode } from '@/types/api'

/** Hesabım → Abonelik kartının saf kuralları (contract WEB_HESABIM §2). */
export const EXPIRY_WARNING_DAYS = 7
export const RECENT_PAYMENT_COUNT = 3
/** "Süresiz" hesapta bitiş ve kalan gün yalnız bitişe bu kadar gün kalınca yazılır. */
export const UNLIMITED_VISIBLE_DAYS = 30

export function showsExpiry(planCode: UsagePlanCode, remaining: number): boolean {
  return planCode !== 'paid' || remaining <= UNLIMITED_VISIBLE_DAYS
}

export type SubscriptionTone = 'calm' | 'warning' | 'error'

/** Son 7 gün (kalan 0–7) ve tolerans uyarı renginde, salt okunur hata renginde. */
export function subscriptionTone(days: number, status: AccountState): SubscriptionTone {
  if (status === 'read_only') return 'error'
  if (status === 'grace' || days <= EXPIRY_WARNING_DAYS) return 'warning'
  return 'calm'
}

/** Denemede ve süresi dolmuşta "Paket Seç", ücretli aktif pakette "Paketi Yenile". */
export function planAction(planCode: UsagePlanCode, status: AccountState): 'choose' | 'renew' {
  return planCode === 'trial' || status !== 'active' ? 'choose' : 'renew'
}

/** Paket adı: sistemdeki mevcut adlar (Deneme / Aylık / Yıllık / Süresiz / Salt okunur). */
export const planLabelKey = (planCode: UsagePlanCode): string => `admin.plan.${planCode}`

/** En yeni ödemeler önce. */
export function recentPayments(notices: readonly PaymentNotice[]): PaymentNotice[] {
  return [...notices]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, RECENT_PAYMENT_COUNT)
}
