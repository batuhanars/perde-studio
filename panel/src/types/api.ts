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

export type PlanCode = 'free' | 'trial' | 'monthly' | 'yearly'

/** `public.plans` satırı. */
export interface PlanInfo {
  code: PlanCode
  name: string
  description: string | null
  features: string[]
  priceTry: number
  durationDays: number | null
  sort: number
}

/**
 * `public.account_usage()` plan kodu. `monthly` / `yearly`: onaylı ödeme. `trial`: kayıt ya da yönetici
 * denemesi. `paid`: abonelik aktif ama kayıt yok (pilot hesap). `expired`: salt okunur.
 */
export type UsagePlanCode = 'monthly' | 'yearly' | 'trial' | 'paid' | 'expired'

/** Hesap durumu: active (bitiş dahil), grace (+7 gün), read_only. */
export type AccountState = 'active' | 'grace' | 'read_only'

/** `public.account_usage()` satırı. */
export interface AccountUsage {
  planCode: UsagePlanCode
  ordersCreated: number
  /** YYYY-MM-DD */
  subscriptionEndsOn: string
  status: AccountState
  /** YYYY-MM-DD: bitiş + 8 (salt okunur olacağı gün) */
  readOnlyFrom: string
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

// ── Sistem yöneticisi (`admin_*` RPC'leri) ──────────────────────────────────

/** `admin_payment_notices` satırı. */
export interface AdminPaymentNotice {
  id: string
  companyId: string
  companyName: string
  paymentReference: string
  planCode: PlanCode
  planName: string
  amountTry: number
  planPriceTry: number
  note: string | null
  status: PaymentStatus
  createdAt: string
  decidedAt: string | null
  decisionNote: string | null
  /** YYYY-MM-DD, firmanın bugünkü bitişi */
  currentEndsOn: string
  /** Bekleyen bildirim onaylanırsa yeni bitiş; diğerlerinde `null`. */
  newEndsOn: string | null
}

/** `admin_companies` satırı. */
export interface AdminCompanyRow {
  id: string
  name: string
  city: string | null
  ownerName: string | null
  ownerEmail: string | null
  ownerPhone: string | null
  paymentReference: string
  planCode: UsagePlanCode
  status: AccountState
  /** YYYY-MM-DD */
  subscriptionEndsOn: string
  ordersCreated: number
  createdAt: string
  /** Aynı sahip telefonu başka bir firmada da geçiyor. */
  samePhone: boolean
}

export interface AdminSubscriptionChange {
  id: string
  kind: 'payment' | 'trial'
  planCode: PlanCode | null
  days: number
  oldEndsOn: string
  newEndsOn: string
  note: string | null
  createdAt: string
}

/** `admin_company(id)`: profil + sayılar + geçmiş. Müşteri adı ve sipariş içeriği yoktur. */
/** Firmanın kendi silme talebi (`account_deletion_requests`, RLS: yalnız kendi firması). */
export interface DeletionRequest {
  id: string
  status: 'pending' | 'cancelled' | 'completed'
  requestedAt: string
  /** YYYY-MM-DD: bu günden sonra silinebilir */
  deleteAfter: string
}

/** `admin_deletion_requests` satırı. */
export interface AdminDeletionRequest {
  id: string
  companyId: string
  companyName: string
  ownerName: string | null
  ownerEmail: string | null
  requestedAt: string
  deleteAfter: string
  status: 'pending' | 'cancelled' | 'completed'
  completedAt: string | null
  /** Bekliyor ve `deleteAfter` geçti: yönetici silebilir. */
  canDelete: boolean
}

/** `admin_deleted_companies` satırı. */
export interface AdminDeletedCompany {
  id: string
  name: string
  paymentReference: string
  deletedAt: string
}

/** `admin_company_devices` satırı: tabletin açılışta bildirdiği sürüm ve model (Cihaz Bilgisi). */
export interface AdminCompanyDevice {
  memberId: string
  memberName: string
  clientId: string
  appVersion: string
  appBuild: number
  osVersion: string
  deviceModel: string
  firstSeenAt: string
  lastSeenAt: string
}

export interface AdminCompanyDetail {
  id: string
  name: string
  city: string | null
  phone: string | null
  paymentReference: string
  planCode: UsagePlanCode
  status: AccountState
  subscriptionEndsOn: string
  createdAt: string
  owner: { name: string | null; email: string | null; phone: string | null; active: boolean }
  counts: { customers: number; orders: number; ordersCreated: number }
  notices: PaymentNotice[]
  changes: AdminSubscriptionChange[]
  /** Bekleyen silme talebi; yoksa `null`. */
  deletion: { id: string; requestedAt: string; deleteAfter: string } | null
}

/** `admin_plans()` satırı: pasif paketler dahil. */
export interface AdminPlan extends PlanInfo {
  active: boolean
}

export interface BillingSettingsInput {
  accountHolder: string
  bankName: string
  /** Boşluklu ya da boşluksuz; sunucu normalize eder. Boş = ödeme bildirimi kapalı. */
  iban: string
}

export interface PlanUpdateInput {
  code: PlanCode
  name: string
  description: string | null
  features: string[]
  priceTry: number
  durationDays: number | null
  active: boolean
}

/** Bildirim merkezi (Web Bildirim N1). Metinleri sunucu üretir. */
export type NotificationKind =
  'delivery_due' | 'items_missing' | 'subscription_expiring' | 'subscription_expired'

export interface AppNotification {
  id: string
  kind: NotificationKind
  /** Abonelik bildiriminde `null`. */
  orderId: string | null
  title: string
  body: string
  createdAt: string
  readAt: string | null
}

export interface NotificationList {
  /** Bütün okunmamışlar (liste en yeni 50 ile sınırlı). */
  unreadCount: number
  items: AppNotification[]
}
