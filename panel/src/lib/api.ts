import type {
  AccountStatus,
  AccountUsage,
  AuthUser,
  LoginRequest,
  PlanCode,
  PlanInfo,
  SignUpRequest,
} from '@/types/api'
import { ApiError, classifyError, isClientError, toApiError } from '@/lib/errors'
import * as mock from '@/lib/mocks/handlers'
import { getRecoveryClient, getSupabase } from '@/lib/supabase'

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

// ── Gerçek (Supabase) ───────────────────────────────────────────────────────

interface StatusRow {
  member_id: string
  full_name: string
  role: string
  active: boolean
  company_id: string
  company_name: string
  subscription_ends_on: string
  server_now: string
}

/** Ham RPC satırı → `AccountStatus`. `must_change_password` bilinçli olarak alınmaz. */
function parseAccountStatus(data: unknown): AccountStatus | null {
  const first = Array.isArray(data) ? data[0] : data
  if (typeof first !== 'object' || first === null) return null
  const r = first as StatusRow
  return {
    memberId: r.member_id,
    fullName: r.full_name,
    role: r.role === 'owner' ? 'owner' : 'staff',
    active: r.active === true,
    companyId: r.company_id,
    companyName: r.company_name,
    subscriptionEndsOn: String(r.subscription_ends_on).slice(0, 10),
    serverNow: r.server_now,
  }
}

function toAuthUser(user: {
  id: string
  email?: string
  user_metadata?: Record<string, unknown>
}): AuthUser {
  const companyName = user.user_metadata?.company_name
  return {
    id: user.id,
    email: user.email ?? '',
    hasSignupData: typeof companyName === 'string' && companyName.trim() !== '',
  }
}

interface UsageRow {
  plan_code: string
  orders_created: number
  order_limit: number | null
  subscription_ends_on: string
}

function parseAccountUsage(data: unknown): AccountUsage | null {
  const first = Array.isArray(data) ? data[0] : data
  if (typeof first !== 'object' || first === null) return null
  const r = first as UsageRow
  return {
    planCode: r.plan_code === 'free' ? 'free' : 'paid',
    ordersCreated: r.orders_created,
    orderLimit: r.order_limit,
    subscriptionEndsOn: String(r.subscription_ends_on).slice(0, 10),
  }
}

interface PlanRow {
  code: PlanCode
  name: string
  description: string | null
  features: string[]
  price_try: number | string
  duration_days: number | null
  order_limit: number | null
  sort: number
}

function parsePlan(r: PlanRow): PlanInfo {
  return {
    code: r.code,
    name: r.name,
    description: r.description,
    features: r.features,
    priceTry: Number(r.price_try),
    durationDays: r.duration_days,
    orderLimit: r.order_limit,
    sort: r.sort,
  }
}

/** Kurtarma istemcisinde doğrulanmış jeton (yalnız bellekte). */
let verifiedTokenHash: string | null = null

const realAuth = {
  async getUser(): Promise<AuthUser | null> {
    try {
      const { data, error } = await getSupabase().auth.getSession()
      if (error) throw error
      return data.session ? toAuthUser(data.session.user) : null
    } catch (error) {
      throw toApiError(error)
    }
  },
  async signIn(payload: LoginRequest, captchaToken?: string): Promise<AuthUser> {
    try {
      const { data, error } = await getSupabase().auth.signInWithPassword({
        ...payload,
        options: { captchaToken },
      })
      if (error) throw error
      return toAuthUser(data.user)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async signOut(): Promise<void> {
    try {
      await getSupabase().auth.signOut({ scope: 'local' })
    } catch {
      // yerel kapatma başarısızsa çağıran zaten oturumu temizliyor
    }
  },
  /** Adres kayıtlı olmasa da başarı döner (Supabase böyle davranır). Bağlantıyı e-posta şablonu kurar. */
  async requestPasswordReset(email: string, captchaToken?: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.resetPasswordForEmail(email, { captchaToken })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  /**
   * Kayıt: sihirbaz verisi `user_metadata`'ya yazılır, firma doğrulamadan sonra `complete_signup` ile
   * açılır. Aynı adres kayıtlıysa da başarı döner (Supabase adres varlığını belli etmez).
   */
  async signUp(payload: SignUpRequest, captchaToken?: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.signUp({
        email: payload.email,
        password: payload.password,
        options: {
          captchaToken,
          data: {
            full_name: payload.fullName,
            phone: payload.phone,
            company_name: payload.companyName,
            company_phone: payload.companyPhone,
            city: payload.city,
            kvkk_version: payload.kvkkVersion,
            terms_version: payload.termsVersion,
            accepted_at: payload.acceptedAt,
          },
        },
      })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  async resendSignupEmail(email: string, captchaToken?: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.resend({
        type: 'signup',
        email,
        options: { captchaToken },
      })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** Ana istemcide doğrulanır; oturum kalıcıdır (kişinin kendi yeni hesabı). */
  async verifySignup(tokenHash: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.verifyOtp({
        token_hash: tokenHash,
        type: 'signup',
      })
      if (error) {
        if (classifyError(error) === 'unknown' && isClientError(error)) {
          throw new ApiError('link_expired')
        }
        throw error
      }
    } catch (error) {
      throw toApiError(error)
    }
  },
  /**
   * Jeton yalnız bellekteki kurtarma istemcisinde doğrulanır. Doğrulamadan sonra `updateUser`
   * düşerse oturum bellekte kalır, yeniden denemede yalnız `updateUser` çağrılır (jeton harcanmış).
   * Başarıda iki istemcide de yerel oturum kapatılır.
   */
  async resetPassword(tokenHash: string, newPassword: string): Promise<void> {
    const recovery = getRecoveryClient()
    if (verifiedTokenHash !== tokenHash) {
      try {
        const { error } = await recovery.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
        if (error) {
          if (classifyError(error) === 'unknown' && isClientError(error)) {
            throw new ApiError('link_expired')
          }
          throw error
        }
        verifiedTokenHash = tokenHash
      } catch (error) {
        throw toApiError(error)
      }
    }
    try {
      const { error } = await recovery.auth.updateUser({ password: newPassword })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
    await realAuth.cancelPasswordReset()
    await getSupabase()
      .auth.signOut({ scope: 'local' })
      .catch(() => undefined)
  },
  /** Sıfırlama sayfasından ayrılırken: bellekteki kurtarma oturumunu en iyi çabayla siler. */
  async cancelPasswordReset(): Promise<void> {
    if (verifiedTokenHash === null) return
    verifiedTokenHash = null
    await getRecoveryClient()
      .auth.signOut({ scope: 'local' })
      .catch(() => undefined)
  },
  /** Sunucu oturumu reddedince ya da çıkışta çağrılır; aboneliği bırakan fonksiyonu döner. */
  onSignedOut(callback: () => void): () => void {
    const { data } = getSupabase().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') callback()
    })
    return () => data.subscription.unsubscribe()
  },
}

const realAccount = {
  /** Satır yoksa (firmaya bağlı olmayan kullanıcı) `null`. */
  async status(): Promise<AccountStatus | null> {
    try {
      const { data, error } = await getSupabase().rpc('account_status')
      if (error) throw error
      return parseAccountStatus(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** İdempotent: firma zaten varsa mevcut firma kimliği döner. */
  async completeSignup(): Promise<string> {
    try {
      const { data, error } = await getSupabase().rpc('complete_signup')
      if (error) throw error
      return String(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async usage(): Promise<AccountUsage | null> {
    try {
      const { data, error } = await getSupabase().rpc('account_usage')
      if (error) throw error
      return parseAccountUsage(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
}

const realPlans = {
  async list(): Promise<PlanInfo[]> {
    try {
      const { data, error } = await getSupabase()
        .from('plans')
        .select('code, name, description, features, price_try, duration_days, order_limit, sort')
        .order('sort')
      if (error) throw error
      return (data as PlanRow[]).map(parsePlan)
    } catch (error) {
      throw toApiError(error)
    }
  },
}

// ── Public API: mock ya da gerçek imzaya transparan ─────────────────────────

export const api = {
  auth: USE_MOCKS
    ? {
        getUser: mock.mockGetUser,
        signIn: mock.mockSignIn,
        signOut: mock.mockSignOut,
        requestPasswordReset: mock.mockRequestPasswordReset,
        signUp: mock.mockSignUp,
        resendSignupEmail: mock.mockResendSignupEmail,
        verifySignup: mock.mockVerifySignup,
        resetPassword: mock.mockResetPassword,
        cancelPasswordReset: mock.mockCancelPasswordReset,
        onSignedOut: mock.mockOnSignedOut,
      }
    : realAuth,

  account: USE_MOCKS
    ? {
        status: mock.mockAccountStatus,
        completeSignup: mock.mockCompleteSignup,
        usage: mock.mockAccountUsage,
      }
    : realAccount,

  plans: USE_MOCKS ? { list: mock.mockPlans } : realPlans,
}
