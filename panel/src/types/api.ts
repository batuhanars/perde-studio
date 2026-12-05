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
