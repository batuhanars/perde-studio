import type {
  AdminSupportPage,
  AdminSupportRow,
  AdminSupportThread,
  Announcement,
  AnnouncementInput,
  AnnouncementRecipient,
  AnnounceResult,
  SupportCreateInput,
  SupportFilter,
  SupportListItem,
  SupportMessage,
  SupportSummary,
  SupportThread,
} from '@/types/support'
import { toApiError } from '@/lib/errors'
import * as mock from '@/lib/mocks/support'
import { getSupabase } from '@/lib/supabase'

/** Destek talepleri RPC'leri; `api.support` / `api.adminSupport` olarak `api.ts`'ten açılır. */
type Row = Record<string, unknown>

const str = (value: unknown): string => String(value ?? '')
const strOrNull = (value: unknown): string | null =>
  value === null || value === undefined ? null : String(value)

async function rpc(name: string, args?: Record<string, unknown>): Promise<unknown> {
  try {
    const { data, error } = await getSupabase().rpc(name, args)
    if (error) throw error
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

function summary(r: Row): SupportSummary {
  return {
    id: str(r.id),
    no: Number(r.no),
    category: str(r.category) as SupportSummary['category'],
    subject: str(r.subject),
    status: str(r.status) as SupportSummary['status'],
    createdAt: str(r.created_at),
    lastMessageAt: str(r.last_message_at),
  }
}

function listItem(r: Row): SupportListItem {
  return {
    ...summary(r),
    messageCount: Number(r.message_count ?? 0),
    lastAuthor: (r.last_author ?? null) as SupportListItem['lastAuthor'],
    lastBody: str(r.last_body),
  }
}

function message(r: Row): SupportMessage {
  return {
    id: str(r.id),
    author: r.author === 'admin' ? 'admin' : 'customer',
    body: str(r.body),
    createdAt: str(r.created_at),
    emailStatus: (r.email_status ?? null) as SupportMessage['emailStatus'],
  }
}

function thread(r: Row): SupportThread {
  return { ...summary(r), messages: (r.messages as Row[]).map(message) }
}

function adminRow(r: Row): AdminSupportRow {
  return { ...listItem(r), companyId: str(r.company_id), companyName: strOrNull(r.company_name) }
}

function adminThread(r: Row): AdminSupportThread {
  const c = r.company as Row
  const d = r.device as Row | null
  return {
    ...thread(r),
    memberName: strOrNull(r.member_name),
    company: {
      id: str(c.id),
      name: strOrNull(c.name),
      ownerName: strOrNull(c.owner_name),
      ownerEmail: strOrNull(c.owner_email),
      ownerPhone: strOrNull(c.owner_phone),
      planCode: str(c.plan_code) as AdminSupportThread['company']['planCode'],
      subscriptionEndsOn: str(c.subscription_ends_on).slice(0, 10),
      accountState: str(c.account_state) as AdminSupportThread['company']['accountState'],
    },
    device: d
      ? {
          appVersion: str(d.app_version),
          appBuild: Number(d.app_build),
          deviceModel: str(d.device_model),
          lastSeenAt: str(d.last_seen_at),
        }
      : null,
  }
}

const realSupport = {
  async list(): Promise<SupportListItem[]> {
    return ((await rpc('support_list')) as Row[]).map(listItem)
  },
  async get(id: string): Promise<SupportThread> {
    return thread((await rpc('support_get', { p_request: id })) as Row)
  },
  /** Yeni talebin kimliğini döner. */
  async create(input: SupportCreateInput): Promise<string> {
    return str(
      await rpc('support_create', {
        p_category: input.category,
        p_subject: input.subject,
        p_body: input.body,
      }),
    )
  },
  async reply(id: string, body: string): Promise<void> {
    await rpc('support_reply', { p_request: id, p_body: body })
  },
  async close(id: string): Promise<void> {
    await rpc('support_close', { p_request: id })
  },
  /** Bu talebin cevap bildirimlerini okundu yapar. */
  async markSeen(id: string): Promise<void> {
    await rpc('support_mark_seen', { p_request: id })
  },
}

const realAdminSupport = {
  async list(status: SupportFilter, page: number, search: string): Promise<AdminSupportPage> {
    const r = (await rpc('admin_support_list', {
      p_status: status,
      p_page: page,
      p_search: search,
    })) as Row
    return {
      total: Number(r.total),
      page: Number(r.page),
      pageSize: Number(r.page_size),
      counts: r.counts as AdminSupportPage['counts'],
      items: (r.items as Row[]).map(adminRow),
    }
  },
  async waitingCount(): Promise<number> {
    return Number(await rpc('admin_support_waiting_count'))
  },
  async get(id: string): Promise<AdminSupportThread> {
    return adminThread((await rpc('admin_support_get', { p_request: id })) as Row)
  },
  async reply(id: string, body: string): Promise<void> {
    await rpc('admin_support_reply', { p_request: id, p_body: body })
  },
  async close(id: string): Promise<void> {
    await rpc('admin_support_close', { p_request: id })
  },
  async announce(input: AnnouncementInput): Promise<AnnounceResult> {
    const r = (await rpc('admin_announce', {
      p_id: input.id,
      p_title: input.title,
      p_body: input.body,
      p_audience: input.audience,
      p_company_ids: input.companyIds.length ? input.companyIds : null,
    })) as Row
    return {
      sent: Number(r.sent),
      repeated: r.repeated === true,
      audience: str(r.audience) as AnnounceResult['audience'],
    }
  },
  async announcements(): Promise<Announcement[]> {
    return ((await rpc('admin_announcements')) as Row[]).map((r) => ({
      id: str(r.id),
      title: str(r.title),
      body: str(r.body),
      createdAt: str(r.created_at),
      recipientCount: Number(r.recipient_count),
      audience: str(r.audience) as Announcement['audience'],
      companyCount: Number(r.company_count),
      readCount: r.read_count === null ? null : Number(r.read_count),
      companyNames: Array.isArray(r.company_names) ? r.company_names.map(str) : null,
    }))
  },
  async announcementRecipients(id: string): Promise<AnnouncementRecipient[]> {
    return ((await rpc('admin_announcement_recipients', { p_id: id })) as Row[]).map((r) => ({
      companyId: str(r.company_id),
      companyName: strOrNull(r.company_name),
      read: r.read === true,
      readAt: strOrNull(r.read_at),
    }))
  },
  async deleteAnnouncement(id: string): Promise<void> {
    await rpc('admin_announcement_delete', { p_id: id })
  },
}

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

export const supportApi: typeof realSupport = USE_MOCKS ? mock.mockSupport : realSupport
export const adminSupportApi: typeof realAdminSupport = USE_MOCKS
  ? mock.mockAdminSupport
  : realAdminSupport
