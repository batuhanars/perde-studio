import type { AccountStatus, MemberRole } from '@/types/api'

const DAY_MS = 86_400_000
/** Abonelik günü İstanbul takvimine göre (Türkiye sabit UTC+3), tabletle aynı kural. */
const ISTANBUL_OFFSET_MS = 3 * 3_600_000

/** Bitiş gününe kalan tam gün; bitiş günü 0, ertesi gün -1. Saat sunucudan gelir (`serverNow`). */
export function daysLeft(status: AccountStatus): number {
  const [year, month, day] = status.subscriptionEndsOn.split('-').map(Number)
  const endDay = Date.UTC(year, month - 1, day)
  const nowMs = new Date(status.serverNow).getTime()
  const today = Math.floor((nowMs + ISTANBUL_OFFSET_MS) / DAY_MS) * DAY_MS
  return Math.round((endDay - today) / DAY_MS)
}

/** Ekranda yazılan kalan gün (bugün dahil): Ana sayfa, Paketler ve Hesabım aynı sayıyı gösterir. */
export function remainingDays(status: AccountStatus): number {
  return daysLeft(status) + 1
}

/** Üye aktif ve abonelik bitmemişse hesap aktiftir (tabletteki `evaluateAccess` kilidinin karşılığı). */
export function isAccountActive(status: AccountStatus): boolean {
  return status.active && daysLeft(status) >= 0
}

/**
 * Ayar yazma kuralı (Web D10a): yalnız yönetici ve pasif olmayan üye. Abonelik süresi dolması engellemez
 * (sunucu ayar tablolarını abonelik kapısından muaf tutar); bu yüzden `isAccountActive` değil `status.active`
 * (`members.active`) kullanılır.
 */
export function canWriteSettings(status: AccountStatus | null | undefined): boolean {
  return status?.role === 'owner' && status.active
}

export const ROLE_LABEL_KEYS: Record<MemberRole, string> = {
  owner: 'account.role.owner',
  staff: 'account.role.staff',
}
