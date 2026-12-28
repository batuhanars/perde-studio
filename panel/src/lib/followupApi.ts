import type {
  CompanyNote,
  CompanyNoteInput,
  CompanyUsage,
  CompanyWebDevice,
  DueReminder,
  WebDevicePeople,
} from '@/types/followup'
import { parseWebBrowser, parseWebDevice } from '@/lib/webDevices'
import { toApiError } from '@/lib/errors'
import * as mock from '@/lib/mocks/followup'
import { getSupabase } from '@/lib/supabase'

/** Yönetici takip RPC'leri; `api.followup` olarak `api.ts`'ten açılır. */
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

const real = {
  async usage(): Promise<CompanyUsage[]> {
    return ((await rpc('admin_company_usage')) as Row[]).map((r) => ({
      companyId: str(r.company_id),
      lastUsedAt: strOrNull(r.last_used_at),
      lastOrderAt: strOrNull(r.last_order_at),
    }))
  },
  async notes(companyId: string): Promise<CompanyNote[]> {
    return ((await rpc('admin_company_notes', { p_company: companyId })) as Row[]).map((r) => ({
      id: str(r.id),
      body: str(r.body),
      remindOn: strOrNull(r.remind_on),
      doneAt: strOrNull(r.done_at),
      createdAt: str(r.created_at),
    }))
  },
  async saveNote(input: CompanyNoteInput): Promise<void> {
    await rpc('admin_company_note_save', {
      p_id: input.id,
      p_company: input.companyId,
      p_body: input.body,
      p_remind_on: input.remindOn,
    })
  },
  async setNoteDone(id: string, done: boolean): Promise<void> {
    await rpc('admin_company_note_done', { p_id: id, p_done: done })
  },
  async deleteNote(id: string): Promise<void> {
    await rpc('admin_company_note_delete', { p_id: id })
  },
  async reminders(): Promise<DueReminder[]> {
    return ((await rpc('admin_due_reminders')) as Row[]).map((r) => ({
      id: str(r.id),
      companyId: str(r.company_id),
      companyName: str(r.company_name),
      body: str(r.body),
      remindOn: str(r.remind_on),
    }))
  },
  async signupCount(since: string): Promise<number> {
    return Number(await rpc('admin_signup_count', { p_since: since }))
  },
  async webDevices(companyId: string): Promise<CompanyWebDevice[]> {
    return ((await rpc('admin_company_web_devices', { p_company: companyId })) as Row[]).map(
      (r) => ({
        memberId: str(r.member_id),
        memberName: str(r.member_name),
        device: parseWebDevice(r.device),
        browser: parseWebBrowser(r.browser),
        lastSeenAt: str(r.last_seen_at),
      }),
    )
  },
  async appPeople(): Promise<number> {
    return Number(await rpc('admin_app_people'))
  },
  async webDeviceSummary(): Promise<WebDevicePeople[]> {
    return ((await rpc('admin_web_device_summary')) as Row[]).map((r) => ({
      device: parseWebDevice(r.device),
      people: Number(r.people),
    }))
  },
}

export const followupApi: typeof real =
  import.meta.env.VITE_USE_MOCKS === 'true' ? mock.mockFollowup : real
