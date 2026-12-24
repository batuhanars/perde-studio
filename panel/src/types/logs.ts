/** Yönetici kayıtları (yalnız sistem yöneticisi görür). Contract: YONETICI_KAYITLARI_CONTRACT.md */
export const ACTIVITY_KINDS = [
  'sign_in',
  'customer_deleted',
  'customer_archived',
  'customer_unarchived',
  'order_created',
  'order_completed',
  'order_reopened',
  'order_cancelled',
  'order_uncancelled',
  'order_archived',
  'order_unarchived',
  'order_deleted',
  'room_deleted',
  'window_deleted',
  'fabric_deleted',
  'brand_deleted',
  'subscription_extended',
  'payment_reported',
  'payment_approved',
  'payment_rejected',
  'payment_cancelled',
  'deletion_requested',
  'deletion_cancelled',
] as const

export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export const ACTIVITY_SOURCES = ['tablet', 'panel'] as const
export const ERROR_SOURCES = ['tablet', 'panel', 'server'] as const

export type LogSource = (typeof ERROR_SOURCES)[number]

export interface LogFilter {
  companyId: string | null
  kind: string | null
  source: string | null
  /** YYYY-MM-DD */
  from: string | null
  to: string | null
  page: number
}

export interface LogPage<T> {
  /** Kayıt toplama açık mı (sunucudaki anahtar). */
  enabled: boolean
  total: number
  pageSize: number
  items: T[]
}

export interface ActivityRow {
  id: number
  at: string
  companyName: string | null
  memberName: string | null
  actor: 'member' | 'admin' | 'system'
  source: 'tablet' | 'panel' | null
  kind: ActivityKind
  orderNumber: number | null
  detail: {
    type?: string
    days?: number
    new_ends_on?: string
    app_version?: string
  }
}

export interface ErrorRow {
  id: number
  companyName: string | null
  source: LogSource
  version: string | null
  kind: string
  message: string
  stack: string | null
  route: string | null
  count: number
  lastAt: string
}

export interface ErrorPage extends LogPage<ErrorRow> {
  /** Süzgeçteki "tür" seçenekleri. */
  kinds: string[]
}

export interface ClientErrorReport {
  version: string
  kind: string
  message: string
  stack: string | null
  route: string | null
}
