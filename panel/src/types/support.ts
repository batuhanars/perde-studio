import type { UsagePlanCode } from '@/types/api'

/** Destek talepleri (Web Destek): `support_*` ve `admin_support_*` RPC yanıtları. */
export const SUPPORT_CATEGORIES = ['tablet', 'panel', 'billing', 'suggestion', 'other'] as const
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]
export type SupportStatus = 'waiting' | 'answered' | 'closed'
export type SupportFilter = 'open' | 'answered' | 'closed' | 'all'

/** Sunucudaki sınırlarla aynı: yeni talebin içeriği en az 5, cevaplar en az 1 karakter. */
export const SUBJECT_MIN = 3
export const SUBJECT_MAX = 120
export const FIRST_BODY_MIN = 5
export const BODY_MAX = 5000
export const TITLE_MIN = 3
export const TITLE_MAX = 100
export const ANNOUNCEMENT_MIN = 5
export const ANNOUNCEMENT_MAX = 1000

export type AnnouncementAudience = 'all' | 'only' | 'except' | 'test'

export interface Announcement {
  id: string
  title: string
  body: string
  createdAt: string
  recipientCount: number
  audience: AnnouncementAudience
  /** Alıcı firma sayısı. */
  companyCount: number
  /** Okuyan firma sayısı; `null` bilinmiyor (bildirimi silinmiş eski duyuru). */
  readCount: number | null
  /** `only`: seçilenler, `except`: hariç tutulanlar (silinmiş firmalar yok, boş olabilir). Diğerlerinde `null`. */
  companyNames: string[] | null
}

export interface AnnouncementInput {
  /** Panel üretir: aynı kimlikle ikinci çağrı yeni bildirim göndermez. */
  id: string
  title: string
  body: string
  audience: AnnouncementAudience
  /** Yalnız `only` / `except` için dolu. */
  companyIds: string[]
}

export interface AnnounceResult {
  sent: number
  repeated: boolean
  /** İlk gönderimin alıcı türü. */
  audience: AnnouncementAudience
}

export interface AnnouncementRecipient {
  companyId: string
  companyName: string | null
  read: boolean
  readAt: string | null
}

export interface SupportSummary {
  id: string
  no: number
  category: SupportCategory
  subject: string
  status: SupportStatus
  createdAt: string
  lastMessageAt: string
}

/** Liste satırı: son iletinin başı tek satıra indirilmiş gelir. */
export interface SupportListItem extends SupportSummary {
  messageCount: number
  lastAuthor: SupportMessage['author'] | null
  lastBody: string
}

export interface SupportMessage {
  id: string
  author: 'customer' | 'admin'
  body: string
  createdAt: string
  /** Yalnız yönetici yanıtında. */
  emailStatus: 'sent' | 'pending' | 'failed' | null
}

export interface SupportThread extends SupportSummary {
  messages: SupportMessage[]
}

export interface AdminSupportRow extends SupportListItem {
  companyId: string
  companyName: string | null
}

export interface AdminSupportPage {
  total: number
  page: number
  pageSize: number
  /** Sekme sayıları; aramaya uyar. */
  counts: Record<SupportFilter, number>
  items: AdminSupportRow[]
}

export interface AdminSupportThread extends SupportThread {
  memberName: string | null
  company: {
    id: string
    name: string | null
    ownerName: string | null
    ownerEmail: string | null
    ownerPhone: string | null
    planCode: UsagePlanCode
    subscriptionEndsOn: string
    accountState: 'active' | 'grace' | 'read_only'
  }
  /** Firmanın en son görülen tableti. */
  device: { appVersion: string; appBuild: number; deviceModel: string; lastSeenAt: string } | null
}

export interface SupportCreateInput {
  category: SupportCategory
  subject: string
  body: string
}
