import type { AccountStatus, AuthUser, LoginRequest } from '@/types/api'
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

function toAuthUser(user: { id: string; email?: string }): AuthUser {
  return { id: user.id, email: user.email ?? '' }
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
  async signIn(payload: LoginRequest): Promise<AuthUser> {
    try {
      const { data, error } = await getSupabase().auth.signInWithPassword(payload)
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
  async requestPasswordReset(email: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.resetPasswordForEmail(email)
      if (error) throw error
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
}

// ── Public API: mock ya da gerçek imzaya transparan ─────────────────────────

export const api = {
  auth: USE_MOCKS
    ? {
        getUser: mock.mockGetUser,
        signIn: mock.mockSignIn,
        signOut: mock.mockSignOut,
        requestPasswordReset: mock.mockRequestPasswordReset,
        resetPassword: mock.mockResetPassword,
        cancelPasswordReset: mock.mockCancelPasswordReset,
        onSignedOut: mock.mockOnSignedOut,
      }
    : realAuth,

  account: USE_MOCKS ? { status: mock.mockAccountStatus } : realAccount,
}
