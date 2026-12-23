import type {
  AccountState,
  AdminCompanyDevice,
  AdminDeletedCompany,
  AdminDeletionRequest,
  DeletionRequest,
  AdminCompanyDetail,
  AdminCompanyRow,
  AdminPaymentNotice,
  AdminSubscriptionChange,
  NotificationKind,
  NotificationList,
  PaymentNotice,
  PaymentStatus,
  PlanCode,
  PlanInfo,
  UsagePlanCode,
} from '@/types/api'
import { ApiError } from '@/lib/errors'

/** RPC satırlarını panel tiplerine çevirir (`api.ts` dışına Supabase satır biçimi sızmaz). */

type Row = Record<string, unknown>

const str = (v: unknown): string => String(v ?? '')
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v))
const day = (v: unknown): string => String(v).slice(0, 10)
// `numeric` sütunları JSON'da sayı ya da metin gelebilir; bunlar sunucu değeridir, kullanıcı girdisi değil.
const num = (v: unknown): number => Number(v)

/** Bilinmeyen durum (sunucu ileride yeni değer eklerse) aktif sayılır. */
export function parseState(v: unknown): AccountState {
  return v === 'grace' || v === 'read_only' ? v : 'active'
}

/** `notifications_list` yanıtı (`{ unread_count, items }`) → `NotificationList`. */
export function parseNotificationList(data: unknown): NotificationList {
  const r = (data ?? {}) as Row
  const items = Array.isArray(r.items) ? (r.items as Row[]) : []
  return {
    unreadCount: num(r.unread_count ?? 0),
    items: items.map((item) => ({
      id: str(item.id),
      kind: str(item.kind) as NotificationKind,
      orderId: strOrNull(item.order_id),
      title: str(item.title),
      body: str(item.body),
      createdAt: str(item.created_at),
      readAt: strOrNull(item.read_at),
    })),
  }
}

export interface PlanRow {
  code: PlanCode
  name: string
  description: string | null
  features: string[]
  price_try: number | string
  duration_days: number | null
  sort: number
}

export function parsePlan(r: PlanRow): PlanInfo {
  return {
    code: r.code,
    name: r.name,
    description: r.description,
    features: r.features,
    priceTry: Number(r.price_try),
    durationDays: r.duration_days,
    sort: r.sort,
  }
}

export interface NoticeRow {
  id: string
  plan_code: PlanCode
  amount_try: number | string
  plan_price_try: number | string
  note: string | null
  status: PaymentStatus
  created_at: string
  decided_at: string | null
  decision_note: string | null
}

export function parseNotice(r: NoticeRow): PaymentNotice {
  return {
    id: r.id,
    planCode: r.plan_code,
    amountTry: num(r.amount_try),
    planPriceTry: num(r.plan_price_try),
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    decidedAt: r.decided_at,
    decisionNote: r.decision_note,
  }
}

export function parseAdminNotice(r: Row): AdminPaymentNotice {
  return {
    id: str(r.id),
    companyId: str(r.company_id),
    companyName: str(r.company_name),
    paymentReference: str(r.payment_reference),
    planCode: r.plan_code as PlanCode,
    planName: str(r.plan_name),
    amountTry: num(r.amount_try),
    planPriceTry: num(r.plan_price_try),
    note: strOrNull(r.note),
    status: r.status as PaymentStatus,
    createdAt: str(r.created_at),
    decidedAt: strOrNull(r.decided_at),
    decisionNote: strOrNull(r.decision_note),
    currentEndsOn: day(r.current_ends_on),
    newEndsOn: r.new_ends_on ? day(r.new_ends_on) : null,
  }
}

export function parseAdminCompanyRow(r: Row): AdminCompanyRow {
  return {
    id: str(r.id),
    name: str(r.name),
    city: strOrNull(r.city),
    ownerName: strOrNull(r.owner_name),
    ownerEmail: strOrNull(r.owner_email),
    ownerPhone: strOrNull(r.owner_phone),
    paymentReference: str(r.payment_reference),
    planCode: r.plan_code as UsagePlanCode,
    status: parseState(r.status),
    subscriptionEndsOn: day(r.subscription_ends_on),
    ordersCreated: num(r.orders_created),
    createdAt: str(r.created_at),
    samePhone: r.same_phone === true,
  }
}

export function parseAdminDevice(r: Row): AdminCompanyDevice {
  return {
    memberId: str(r.member_id),
    memberName: str(r.member_name),
    clientId: str(r.client_id),
    appVersion: str(r.app_version),
    appBuild: num(r.app_build),
    osVersion: str(r.os_version),
    deviceModel: str(r.device_model),
    firstSeenAt: str(r.first_seen_at),
    lastSeenAt: str(r.last_seen_at),
  }
}

function parseChange(r: Row): AdminSubscriptionChange {
  return {
    id: str(r.id),
    kind: r.kind === 'trial' ? 'trial' : 'payment',
    planCode: (r.plan_code as PlanCode | null) ?? null,
    days: num(r.days),
    oldEndsOn: day(r.old_ends_on),
    newEndsOn: day(r.new_ends_on),
    note: strOrNull(r.note),
    createdAt: str(r.created_at),
  }
}

export function parseAdminCompany(r: Row): AdminCompanyDetail {
  const owner = (r.owner ?? {}) as Row
  const counts = (r.counts ?? {}) as Row
  return {
    id: str(r.id),
    name: str(r.name),
    city: strOrNull(r.city),
    phone: strOrNull(r.phone),
    paymentReference: str(r.payment_reference),
    planCode: r.plan_code as UsagePlanCode,
    status: parseState(r.status),
    subscriptionEndsOn: day(r.subscription_ends_on),
    createdAt: str(r.created_at),
    owner: {
      name: strOrNull(owner.name),
      email: strOrNull(owner.email),
      phone: strOrNull(owner.phone),
      active: owner.active === true,
    },
    counts: {
      customers: num(counts.customers),
      orders: num(counts.orders),
      ordersCreated: num(counts.orders_created),
    },
    deletion: parseDeletionSummary(r.deletion),
    notices: ((r.notices ?? []) as NoticeRow[]).map(parseNotice),
    changes: ((r.changes ?? []) as Row[]).map(parseChange),
  }
}

function parseDeletionSummary(v: unknown): AdminCompanyDetail['deletion'] {
  if (typeof v !== 'object' || v === null) return null
  const r = v as Row
  return { id: str(r.id), requestedAt: str(r.requested_at), deleteAfter: day(r.delete_after) }
}

const DELETION_STATUSES = new Set(['pending', 'cancelled', 'completed'])
function deletionStatus(v: unknown): DeletionRequest['status'] {
  return DELETION_STATUSES.has(String(v)) ? (v as DeletionRequest['status']) : 'pending'
}

export function parseDeletion(r: Row): DeletionRequest {
  return {
    id: str(r.id),
    status: deletionStatus(r.status),
    requestedAt: str(r.requested_at),
    deleteAfter: day(r.delete_after),
  }
}

export function parseAdminDeletion(r: Row): AdminDeletionRequest {
  return {
    id: str(r.id),
    companyId: str(r.company_id),
    companyName: str(r.company_name),
    ownerName: strOrNull(r.owner_name),
    ownerEmail: strOrNull(r.owner_email),
    requestedAt: str(r.requested_at),
    deleteAfter: day(r.delete_after),
    status: deletionStatus(r.status),
    completedAt: strOrNull(r.completed_at),
    canDelete: r.can_delete === true,
  }
}

export function parseDeletedCompany(r: Row): AdminDeletedCompany {
  return {
    id: str(r.id),
    name: str(r.name),
    paymentReference: str(r.payment_reference),
    deletedAt: str(r.deleted_at),
  }
}

interface PushRejection {
  reason?: unknown
  detail?: unknown
}

/**
 * `sync_push` yanıtındaki ilk ret → panelin hata türü (yoksa `null`). `edit_held` iletisi sunucunun
 * "Ad düzenliyor" metnidir; görünen metni `useWriteError` kurar.
 */
export function pushRejectionError(data: unknown): ApiError | null {
  const rejected = (data as { rejected?: unknown } | null)?.rejected
  if (!Array.isArray(rejected) || rejected.length === 0) return null
  const first = rejected[0] as PushRejection
  const detail = typeof first.detail === 'string' ? first.detail : undefined
  switch (first.reason) {
    case 'edit_held':
      return new ApiError('edit_held', detail)
    case 'permission':
    case 'not_visible':
    case 'not_assignee':
      return new ApiError('permission', detail)
    default:
      return new ApiError('write_rejected', detail)
  }
}
