/** Supabase/ağ hatası → panelin kendi hata türü. Supabase hata nesneleri `api.ts` dışına çıkmaz. */
export type ApiErrorKind =
  | 'invalid_credentials'
  | 'network'
  | 'rate_limited'
  | 'link_expired'
  | 'weak_password'
  | 'email_not_confirmed'
  | 'signup_incomplete'
  | 'same_password'
  | 'reauth_required'
  | 'invalid_code'
  | 'code_required'
  | 'forbidden'
  | 'not_found'
  | 'plan_unavailable'
  | 'billing_not_ready'
  | 'pending_exists'
  | 'not_pending'
  | 'too_early'
  | 'protected_admin'
  | 'invalid_amount'
  | 'invalid_iban'
  | 'invalid_input'
  | 'update_required'
  | 'no_recipients'
  | 'company_without_owner'
  | 'edit_held'
  | 'order_cancelled'
  | 'permission'
  | 'write_rejected'
  | 'unknown'

export class ApiError extends Error {
  readonly kind: ApiErrorKind

  constructor(kind: ApiErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'ApiError'
    this.kind = kind
  }
}

const NETWORK_MESSAGE =
  /network request failed|failed to fetch|network error|fetch failed|networkerror|timed? ?out|load failed/i

interface ErrorLike {
  name?: unknown
  code?: unknown
  message?: unknown
  status?: unknown
}

/** Hata koduna göre eşleme; mesaj metnine bakılmaz. */
const CODE_KINDS: Record<string, ApiErrorKind> = {
  invalid_credentials: 'invalid_credentials',
  invalid_grant: 'invalid_credentials',
  over_email_send_rate_limit: 'rate_limited',
  over_request_rate_limit: 'rate_limited',
  otp_expired: 'link_expired',
  weak_password: 'weak_password',
  email_not_confirmed: 'email_not_confirmed',
  // complete_signup: SU400 eksik/geçersiz kayıt verisi, SU401 e-posta doğrulanmamış
  SU400: 'signup_incomplete',
  SU401: 'email_not_confirmed',
  same_password: 'same_password',
  reauthentication_needed: 'reauth_required',
  // İkinci adım (yönetici girişi)
  mfa_verification_failed: 'invalid_code',
  mfa_challenge_expired: 'invalid_code',
  insufficient_aal: 'code_required',
  // sync_pull: istemci şema sürümü eski (K5 kapısı); iletisi `update_required`
  SY426: 'update_required',
  // order_edit_*: ED403 firma yazılamıyor, ED404 sipariş görünmüyor
  ED403: 'forbidden',
  ED404: 'not_found',
}

/**
 * Ödeme/yönetici RPC'leri (SQLSTATE PY4xx): aynı kod birden çok anlam taşıyabildiği için
 * iletinin kendisine bakılır (sunucu iletileri sabit makine adlarıdır, metin değildir).
 */
const BILLING_MESSAGE_KINDS: Record<string, ApiErrorKind> = {
  forbidden: 'forbidden',
  not_found: 'not_found',
  plan_unavailable: 'plan_unavailable',
  billing_not_ready: 'billing_not_ready',
  pending_exists: 'pending_exists',
  not_pending: 'not_pending',
  too_early: 'too_early',
  protected_admin: 'protected_admin',
  invalid_amount: 'invalid_amount',
  invalid_iban: 'invalid_iban',
  invalid_note: 'invalid_input',
  invalid_days: 'invalid_input',
  invalid_price: 'invalid_input',
  invalid_input: 'invalid_input',
  // duyuru alıcıları
  no_recipients: 'no_recipients',
  company_without_owner: 'company_without_owner',
  // destek talebi günlük/saatlik sınırı
  too_many: 'rate_limited',
}

export function classifyError(error: unknown): ApiErrorKind {
  if (error instanceof ApiError) return error.kind
  if (typeof error !== 'object' || error === null) return 'unknown'
  const e = error as ErrorLike
  const code = typeof e.code === 'string' ? e.code : ''
  const name = typeof e.name === 'string' ? e.name : ''
  const message = typeof e.message === 'string' ? e.message : ''

  const status = typeof e.status === 'number' ? e.status : 0

  if (/^PY\d{3}$/.test(code)) {
    const kind = BILLING_MESSAGE_KINDS[message]
    if (kind) return kind
  }
  if (code in CODE_KINDS) return CODE_KINDS[code]
  if (status === 429) return 'rate_limited'
  if (name === 'AuthRetryableFetchError') return 'network'
  if (NETWORK_MESSAGE.test(message)) return 'network'
  return 'unknown'
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError(classifyError(error), error instanceof Error ? error.message : undefined)
}

/** HTTP durumu 4xx olan sunucu hatası mı (ağ/sunucu çökmesinden ayırmak için). */
export function isClientError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const status = (error as ErrorLike).status
  return typeof status === 'number' && status >= 400 && status < 500
}
