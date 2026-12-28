import type {
  AccountStatus,
  AccountUsage,
  AdminCompanyDetail,
  AdminCompanyDevice,
  AdminCompanyRow,
  AdminDeletedCompany,
  AdminDeletionRequest,
  AdminPaymentNotice,
  AdminPlan,
  AuthUser,
  BillingInfo,
  BillingSettingsInput,
  DeletionRequest,
  LoginRequest,
  NotificationList,
  PaymentNotice,
  PaymentStatus,
  PlanCode,
  PlanInfo,
  PlanUpdateInput,
  SignUpRequest,
  UsagePlanCode,
} from '@/types/api'
import { ApiError, classifyError, isClientError, toApiError } from '@/lib/errors'
import { mockSecondStepApi, secondStepApi, verifyWithAnyFactor } from '@/lib/secondStepApi'
import * as mock from '@/lib/mocks/handlers'
import * as mockAdmin from '@/lib/mocks/admin'
import * as mockBilling from '@/lib/mocks/billing'
import {
  mockCompanyDataPull,
  mockCompanyDataPush,
  mockReserveOrderNumber,
} from '@/lib/mocks/companyData'
import { mockNotificationsList, mockNotificationsMarkRead } from '@/lib/mocks/notifications'
import { mockEditHoldClaim, mockEditHoldRelease, mockEditHoldStatus } from '@/lib/mocks/editHold'
import { getPanelClientId } from '@/lib/clientId'
import { calendarApi } from '@/lib/calendarApi'
import { mockPushApi, pushApi } from '@/lib/pushApi'
import { adminSupportApi, supportApi } from '@/lib/supportApi'
import { followupApi } from '@/lib/followupApi'
import { logsApi } from '@/lib/logsApi'
import { mockLogsApi } from '@/lib/mocks/logs'
import {
  parseClaimResult,
  parseEditHold,
  type EditClaimResult,
  type EditHoldHolder,
} from '@shared/domain/editHold'
import type { PulledPayload } from '@shared/sync/mapping'
import { parseLiveSignal, type LiveSignal } from '@shared/sync/liveSignal'
import { withPushEnvelope, type PushPayload } from '@shared/sync/pushPayload'
import { CLOUD_SCHEMA_VERSION } from '@shared/sync/schemaVersion'
import {
  parseAdminCompany,
  pushRejectionError,
  pushRejections,
  parseAdminDeletion,
  parseDeletedCompany,
  parseDeletion,
  parseAdminCompanyRow,
  parseAdminDevice,
  parseAdminNotice,
  parseNotice,
  parseNotificationList,
  parsePlan,
  parseState,
  type NoticeRow,
  type PlanRow,
  type PushRejection,
} from '@/lib/api-parsers'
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

const USAGE_PLAN_CODES = new Set<string>(['monthly', 'yearly', 'trial', 'paid', 'expired'])

interface UsageRow {
  plan_code: string
  orders_created: number
  subscription_ends_on: string
  status: string
  read_only_from: string
}

function parseAccountUsage(data: unknown): AccountUsage | null {
  const first = Array.isArray(data) ? data[0] : data
  if (typeof first !== 'object' || first === null) return null
  const r = first as UsageRow
  return {
    // Bilinmeyen kod (sunucu ileride yeni değer eklerse) aktif abonelik sayılır.
    planCode: USAGE_PLAN_CODES.has(r.plan_code) ? (r.plan_code as UsagePlanCode) : 'paid',
    ordersCreated: r.orders_created,
    subscriptionEndsOn: String(r.subscription_ends_on).slice(0, 10),
    status: parseState(r.status),
    readOnlyFrom: String(r.read_only_from).slice(0, 10),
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
  async resetPassword(tokenHash: string, newPassword: string, code?: string): Promise<void> {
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
      // İkinci adımı olan hesapta sunucu önce kodu ister (`code_required`).
      if (code) await verifyWithAnyFactor(recovery, code)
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
  /** Girişli kullanıcının parolası (Hesabım). Sunucu diğer oturumları kapatır. */
  async updatePassword(newPassword: string): Promise<void> {
    try {
      const { error } = await getSupabase().auth.updateUser({ password: newPassword })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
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
        .select('code, name, description, features, price_try, duration_days, sort')
        .order('sort')
      if (error) throw error
      return (data as PlanRow[]).map(parsePlan)
    } catch (error) {
      throw toApiError(error)
    }
  },
}

interface BillingInfoRow {
  account_holder: string
  bank_name: string
  iban: string
  payment_reference: string | null
  /** Eski sunucuda alan yok. */
  is_first_hundred?: boolean
}

const realBilling = {
  async info(): Promise<BillingInfo> {
    try {
      const { data, error } = await getSupabase().rpc('billing_info')
      if (error) throw error
      const first = (Array.isArray(data) ? data[0] : data) as BillingInfoRow | undefined
      return {
        accountHolder: first?.account_holder ?? '',
        bankName: first?.bank_name ?? '',
        iban: first?.iban ?? '',
        paymentReference: first?.payment_reference ?? null,
        isFirstHundred: first?.is_first_hundred === true,
      }
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** Firmanın kendi bildirimleri (RLS: yalnız kendi firması), en yeni üstte. */
  async myPayments(): Promise<PaymentNotice[]> {
    try {
      const { data, error } = await getSupabase()
        .from('payment_notices')
        .select(
          'id, plan_code, amount_try, plan_price_try, note, status, created_at, decided_at, decision_note',
        )
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data as NoticeRow[]).map(parseNotice)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async reportPayment(planCode: PlanCode, amount: number, note: string | null): Promise<string> {
    try {
      const { data, error } = await getSupabase().rpc('report_payment', {
        p_plan_code: planCode,
        p_amount: amount,
        p_note: note,
      })
      if (error) throw error
      return String(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async cancelPayment(id: string): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('cancel_payment', { p_id: id })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}

const realDeletion = {
  /** Firmanın bekleyen silme talebi (RLS: yalnız kendi firması); yoksa `null`. */
  async current(): Promise<DeletionRequest | null> {
    try {
      const { data, error } = await getSupabase()
        .from('account_deletion_requests')
        .select('id, status, requested_at, delete_after')
        .eq('status', 'pending')
        .maybeSingle()
      if (error) throw error
      return data ? parseDeletion(data as Record<string, unknown>) : null
    } catch (error) {
      throw toApiError(error)
    }
  },
  async request(): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('request_account_deletion')
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  async cancel(): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('cancel_account_deletion')
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}

const realCompanyData = {
  /** Tam indirme (imleçsiz): firmanın bütün satırları; istemci sürümü eskiyse SY426 (`update_required`). */
  async pull(): Promise<PulledPayload> {
    try {
      const { data, error } = await getSupabase().rpc('sync_pull', {
        p_after: null,
        p_client: CLOUD_SCHEMA_VERSION,
      })
      if (error) throw error
      return data as PulledPayload
    } catch (error) {
      throw toApiError(error)
    }
  },
  /**
   * Yazma (Web D2): tabletin `sync_push`u. Sunucu satırı reddederse (`rejected`) ilk ret hata olarak fırlar;
   * kabul edilen kısmî satır yoktur (panel her seferinde tek bir değişiklik gönderir).
   */
  async push(payload: PushPayload): Promise<void> {
    throwIfRejected(await pushRaw(payload))
  },
  /** Çok satırlı yazım (Ürün Takibi): reddedilen satırlar döner, hata yalnız istek bütün olarak düşerse. */
  async pushPartial(payload: PushPayload): Promise<PushRejection[]> {
    return pushRejections(await pushRaw(payload))
  },
}

async function pushRaw(payload: PushPayload): Promise<unknown> {
  try {
    const { data, error } = await getSupabase().rpc('sync_push', {
      p_payload: withPushEnvelope(payload, {
        clientSchema: CLOUD_SCHEMA_VERSION,
        clientId: getPanelClientId(),
      }),
    })
    if (error) throw error
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

function throwIfRejected(data: unknown): void {
  const rejection = pushRejectionError(data)
  if (rejection) throw toApiError(rejection)
}

const realOrders = {
  /** Sunucu sayacından tek sipariş numarası ayırır (numara geri verilmez). */
  async reserveNumber(): Promise<number> {
    try {
      const { data, error } = await getSupabase().rpc('reserve_order_numbers', { p_count: 1 })
      if (error) throw error
      const first = (Array.isArray(data) ? data[0] : data) as { first_number?: unknown } | undefined
      const number = Number(first?.first_number)
      if (!Number.isInteger(number) || number < 1) throw new ApiError('write_rejected')
      return number
    } catch (error) {
      throw toApiError(error)
    }
  },
}

/** Düzenleme tutuşu (Web D1): `order_edit_*` RPC'leri. İstemci türü hep `web`, kimlik sekme başına. */
const realEditHold = {
  async status(orderId: string): Promise<EditHoldHolder | null> {
    try {
      const { data, error } = await getSupabase().rpc('order_edit_status', {
        p_order: orderId,
        p_client_id: getPanelClientId(),
      })
      if (error) throw error
      return parseEditHold(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async claim(orderId: string, takeover: boolean): Promise<EditClaimResult> {
    try {
      const { data, error } = await getSupabase().rpc('order_edit_claim', {
        p_order: orderId,
        p_client_kind: 'web',
        p_client_id: getPanelClientId(),
        p_takeover: takeover,
      })
      if (error) throw error
      return parseClaimResult(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async release(orderId: string): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('order_edit_release', {
        p_order: orderId,
        p_client_id: getPanelClientId(),
      })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}

/** Bildirim merkezi (Web Bildirim N1): satırları sunucu üretir, panel okur ve okundu yapar. */
const realNotifications = {
  async list(): Promise<NotificationList> {
    try {
      const { data, error } = await getSupabase().rpc('notifications_list')
      if (error) throw error
      return parseNotificationList(data)
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** `null` = hepsi. */
  async markRead(ids: string[] | null): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('notifications_mark_read', { p_ids: ids })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}

export interface LiveHandlers {
  onSignal: (signal: LiveSignal) => void
  /** Kanal durumu değişince (`SUBSCRIBED`, `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`). */
  onStatus: (status: string) => void
}

/** Yönetici kanalı (DR): yük yalnız tür taşır; "yeniden çek" dışında bilgi yok. */
export interface AdminLiveHandlers {
  onSignal: () => void
  onStatus: (status: string) => void
}

/** Özel kanala abone olur. Oturum belirteci kanala verilir ve yenilenince tekrar verilir. */
function subscribeTopic(
  topic: string,
  onPayload: (payload: unknown) => void,
  onStatus: (status: string) => void,
): () => void {
  const supabase = getSupabase()
  let stopped = false
  const channel = supabase.channel(topic, { config: { private: true } })
  channel.on('broadcast', { event: 'changed' }, (message) => onPayload(message.payload))
  const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED' && session) void supabase.realtime.setAuth(session.access_token)
  })
  void supabase.realtime
    .setAuth()
    .catch(() => undefined)
    .then(() => {
      if (!stopped) channel.subscribe((status) => onStatus(status))
    })
  return () => {
    stopped = true
    authListener.subscription.unsubscribe()
    void supabase.removeChannel(channel)
  }
}

/**
 * Canlı izleme (Web canlı B1): firmanın özel Realtime kanalı `company:<id>`. Yetkiyi sunucudaki `realtime.messages`
 * okuma politikası verir; yük yalnız "değişti" sinyalidir, veri değil. Döndürülen fonksiyon aboneliği bırakır.
 */
const realLive = {
  subscribe(companyId: string, handlers: LiveHandlers): () => void {
    return subscribeTopic(
      `company:${companyId}`,
      (payload) => {
        const signal = parseLiveSignal(payload)
        if (signal) handlers.onSignal(signal)
      },
      handlers.onStatus,
    )
  },
  /** Sistem yöneticisinin `admin` kanalı; okuma yetkisi sunucudaki politikadadır. */
  subscribeAdmin(handlers: AdminLiveHandlers): () => void {
    return subscribeTopic('admin', () => handlers.onSignal(), handlers.onStatus)
  },
}

const realAdmin = {
  async deletions(status: 'pending' | 'all'): Promise<AdminDeletionRequest[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_deletion_requests', {
        p_status: status,
      })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(parseAdminDeletion)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async completeDeletion(id: string): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('admin_complete_deletion', { p_id: id })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  async deletedCompanies(): Promise<AdminDeletedCompany[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_deleted_companies')
      if (error) throw error
      return (data as Record<string, unknown>[]).map(parseDeletedCompany)
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** Panel kolaylığı için; asıl koruma sunucuda (`admin_*` ilk satırda denetler). */
  async isSystemAdmin(): Promise<boolean> {
    try {
      const { data, error } = await getSupabase().rpc('is_system_admin')
      if (error) throw error
      return data === true
    } catch (error) {
      throw toApiError(error)
    }
  },
  async notices(status: PaymentStatus | 'all'): Promise<AdminPaymentNotice[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_payment_notices', { p_status: status })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(parseAdminNotice)
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** Yeni bitiş tarihini (YYYY-MM-DD) döner. */
  async approve(id: string): Promise<string> {
    try {
      const { data, error } = await getSupabase().rpc('admin_approve_payment', { p_id: id })
      if (error) throw error
      return String(data).slice(0, 10)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async reject(id: string, note: string): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('admin_reject_payment', { p_id: id, p_note: note })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  async companies(search: string): Promise<AdminCompanyRow[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_companies', {
        p_search: search.trim() === '' ? null : search,
      })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(parseAdminCompanyRow)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async company(id: string): Promise<AdminCompanyDetail> {
    try {
      const { data, error } = await getSupabase().rpc('admin_company', { p_id: id })
      if (error) throw error
      return parseAdminCompany(data as Record<string, unknown>)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async companyDevices(id: string): Promise<AdminCompanyDevice[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_company_devices', { p_company: id })
      if (error) throw error
      return (data as Record<string, unknown>[]).map(parseAdminDevice)
    } catch (error) {
      throw toApiError(error)
    }
  },
  /** Yeni bitiş tarihini (YYYY-MM-DD) döner. */
  async grantTrial(companyId: string, days: number, note: string | null): Promise<string> {
    try {
      const { data, error } = await getSupabase().rpc('admin_grant_trial', {
        p_company_id: companyId,
        p_days: days,
        p_note: note,
      })
      if (error) throw error
      return String(data).slice(0, 10)
    } catch (error) {
      throw toApiError(error)
    }
  },
  async updateBilling(input: BillingSettingsInput): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('admin_update_billing', {
        p_account_holder: input.accountHolder,
        p_bank_name: input.bankName,
        p_iban: input.iban,
      })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
  async plans(): Promise<AdminPlan[]> {
    try {
      const { data, error } = await getSupabase().rpc('admin_plans')
      if (error) throw error
      return (data as (PlanRow & { active: boolean })[]).map((r) => ({
        ...parsePlan(r),
        active: r.active,
      }))
    } catch (error) {
      throw toApiError(error)
    }
  },
  async updatePlan(input: PlanUpdateInput): Promise<void> {
    try {
      const { error } = await getSupabase().rpc('admin_update_plan', {
        p_code: input.code,
        p_name: input.name,
        p_description: input.description,
        p_features: input.features,
        p_price: input.priceTry,
        p_duration_days: input.durationDays,
        p_order_limit: null,
        p_active: input.active,
      })
      if (error) throw error
    } catch (error) {
      throw toApiError(error)
    }
  },
}

// ── Public API: mock ya da gerçek imzaya transparan ─────────────────────────

/** Mock push: gerçek yolla aynı zarf ve ret → hata dönüşümü. */
async function mockPushRaw(payload: PushPayload): Promise<unknown> {
  if (!navigator.onLine) throw new ApiError('network')
  try {
    return await mockCompanyDataPush(
      withPushEnvelope(payload, {
        clientSchema: CLOUD_SCHEMA_VERSION,
        clientId: getPanelClientId(),
      }),
    )
  } catch (error) {
    throw toApiError(error)
  }
}

const mockCompanyData = {
  pull: mockCompanyDataPull,
  push: async (payload: PushPayload): Promise<void> => throwIfRejected(await mockPushRaw(payload)),
  pushPartial: async (payload: PushPayload): Promise<PushRejection[]> =>
    pushRejections(await mockPushRaw(payload)),
}

export const api = {
  logs: USE_MOCKS ? mockLogsApi : logsApi,
  calendar: calendarApi,
  push: USE_MOCKS ? mockPushApi : pushApi,
  secondStep: USE_MOCKS ? mockSecondStepApi : secondStepApi,
  support: supportApi,
  adminSupport: adminSupportApi,
  followup: followupApi,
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
        updatePassword: mock.mockUpdatePassword,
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

  plans: USE_MOCKS ? { list: mockBilling.mockPlans } : realPlans,

  billing: USE_MOCKS
    ? {
        info: mockBilling.mockBillingInfo,
        myPayments: mockBilling.mockMyPayments,
        reportPayment: mockBilling.mockReportPayment,
        cancelPayment: mockBilling.mockCancelPayment,
      }
    : realBilling,
  companyData: USE_MOCKS ? mockCompanyData : realCompanyData,

  orders: USE_MOCKS ? { reserveNumber: mockReserveOrderNumber } : realOrders,

  notifications: USE_MOCKS
    ? { list: mockNotificationsList, markRead: mockNotificationsMarkRead }
    : realNotifications,

  editHold: USE_MOCKS
    ? { status: mockEditHoldStatus, claim: mockEditHoldClaim, release: mockEditHoldRelease }
    : realEditHold,

  /** Mock modunda hiçbir kanal kurulmaz (no-op). */
  live: USE_MOCKS
    ? {
        subscribe: (() => () => undefined) as typeof realLive.subscribe,
        subscribeAdmin: (() => () => undefined) as typeof realLive.subscribeAdmin,
      }
    : realLive,

  deletion: USE_MOCKS
    ? {
        current: mockBilling.mockDeletionCurrent,
        request: mockBilling.mockDeletionRequest,
        cancel: mockBilling.mockDeletionCancel,
      }
    : realDeletion,

  admin: USE_MOCKS
    ? {
        isSystemAdmin: mockAdmin.mockIsSystemAdmin,
        deletions: mockAdmin.mockDeletions,
        completeDeletion: mockAdmin.mockCompleteDeletion,
        deletedCompanies: mockAdmin.mockDeletedCompanies,
        notices: mockAdmin.mockNotices,
        approve: mockAdmin.mockApprove,
        reject: mockAdmin.mockReject,
        companies: mockAdmin.mockCompanies,
        company: mockAdmin.mockCompany,
        companyDevices: mockAdmin.mockCompanyDevices,
        grantTrial: mockAdmin.mockGrantTrial,
        updateBilling: mockAdmin.mockUpdateBilling,
        plans: mockAdmin.mockPlansAll,
        updatePlan: mockAdmin.mockUpdatePlan,
      }
    : realAdmin,
}
