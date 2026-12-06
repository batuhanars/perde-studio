import { z } from 'zod'

export const loginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})
export type LoginRequest = z.infer<typeof loginRequestSchema>

/** Oturum açmış kullanıcının kimliği (Supabase Auth). */
export interface AuthUser {
  id: string
  email: string
  /** Kayıt sihirbazı verisi var (e-posta doğrulandı ama firma henüz açılmamış olabilir). */
  hasSignupData: boolean
}

/** Kayıt sihirbazının topladığı alanlar (sunucuda `raw_user_meta_data`'ya yazılır). */
export interface SignUpRequest {
  email: string
  password: string
  fullName: string
  phone: string
  companyName: string
  companyPhone: string
  city: string
  kvkkVersion: string
  termsVersion: string
  /** ISO zaman damgası */
  acceptedAt: string
}

export type PlanCode = 'free' | 'monthly' | 'yearly'

/** `public.plans` satırı. */
export interface PlanInfo {
  code: PlanCode
  name: string
  description: string | null
  features: string[]
  priceTry: number
  durationDays: number | null
  /** `null` = sınırsız */
  orderLimit: number | null
  sort: number
}

/**
 * `public.account_usage()` plan kodu. `free`: abonelik yok. `monthly` / `yearly`: onaylı ödeme.
 * `trial`: yönetici verdi. `paid`: abonelik aktif ama kayıt yok (pilot hesap).
 */
export type UsagePlanCode = 'free' | 'monthly' | 'yearly' | 'trial' | 'paid'

/** `public.account_usage()` satırı. */
export interface AccountUsage {
  planCode: UsagePlanCode
  ordersCreated: number
  /** `null` = sınırsız */
  orderLimit: number | null
  /** YYYY-MM-DD */
  subscriptionEndsOn: string
}

/** Aboneliği aktif mi (ücretsiz dışındaki her plan kodu). */
export function hasActiveSubscription(usage: AccountUsage | null): boolean {
  return usage !== null && usage.planCode !== 'free'
}

/** `public.billing_info()`: banka bilgisi + çağıranın firmasının referans kodu. */
export interface BillingInfo {
  accountHolder: string
  bankName: string
  /** Boşluksuz; boş string = henüz girilmemiş. */
  iban: string
  paymentReference: string | null
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

/** Firmanın kendi ödeme bildirimi (`payment_notices`, firma sütunları). */
export interface PaymentNotice {
  id: string
  planCode: PlanCode
  amountTry: number
  planPriceTry: number
  note: string | null
  status: PaymentStatus
  createdAt: string
  decidedAt: string | null
  decisionNote: string | null
}

export type MemberRole = 'owner' | 'staff'

/** `public.account_status()` satırı (must_change_password panelde kullanılmaz). */
export interface AccountStatus {
  memberId: string
  fullName: string
  role: MemberRole
  active: boolean
  companyId: string
  companyName: string
  /** YYYY-MM-DD */
  subscriptionEndsOn: string
  serverNow: string
}
