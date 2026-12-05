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

/** `public.account_usage()` satırı. `paid`: aktif abonelik var (W4'te gerçek paket koduna bağlanır). */
export interface AccountUsage {
  planCode: 'free' | 'paid'
  ordersCreated: number
  /** `null` = sınırsız */
  orderLimit: number | null
  /** YYYY-MM-DD */
  subscriptionEndsOn: string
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
