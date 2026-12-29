import {
  ANNOUNCEMENT_MAX,
  ANNOUNCEMENT_MIN,
  TITLE_MAX,
  TITLE_MIN,
  type Announcement,
  type AnnouncementInput,
  type AnnouncementRecipient,
  type AnnounceResult,
} from '@/types/support'
import { ApiError } from '@/lib/errors'
import { readState } from '@/lib/mocks/billing'
import type { MockCompany } from '@/lib/mocks/billing-seed'

/** Sunucunun `admin_announce*` kurallarını taklit eder; veri sayfa yenilenene kadar durur. */
interface MockAnnouncement {
  id: string
  title: string
  body: string
  createdAt: string
  audience: Announcement['audience']
  companyIds: string[]
  sent: number
  /** `null`: alıcı kaydı yok (bildirimi silinmiş eski duyuru). */
  recipients: { companyId: string; readAt: string | null }[] | null
}

const HOUR_MS = 3_600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString()

const canReceive = (c: MockCompany) => !!c.ownerEmail && !c.ownerInactive

let stored: MockAnnouncement[] | null = null

function seed(): MockAnnouncement[] {
  const ids = readState()
    .companies.filter(canReceive)
    .map((c) => c.id)
  const recipients = (list: string[], readEvery: number) =>
    list.map((companyId, i) => ({ companyId, readAt: i % readEvery === 0 ? ago(20) : null }))
  const item = (
    n: number,
    hours: number,
    title: string,
    body: string,
    audience: MockAnnouncement['audience'],
    companyIds: string[],
    to: string[],
  ): MockAnnouncement => ({
    id: `mock-announcement-${n}`,
    title,
    body,
    createdAt: ago(hours),
    audience,
    companyIds,
    sent: to.length,
    recipients: recipients(to, 2),
  })
  const picked = ids.slice(0, 2)
  const items = [
    item(
      4,
      24,
      'Takvim güncellendi',
      'Randevular artık takvimde.',
      'except',
      picked.slice(0, 1),
      ids.slice(1),
    ),
    item(3, 36, 'Size özel not', 'Kataloğunuz hazırlandı.', 'only', picked, picked),
    item(
      2,
      48,
      'Yeni: ürün takibi',
      'Sipariş ettiğiniz ürünleri artık tek tek işaretleyebilirsiniz.',
      'all',
      [],
      ids,
    ),
    {
      ...item(1, 900, 'Hoş geldiniz', 'Perde Studio kullanımınız açıldı.', 'all', [], ids),
      recipients: null,
    },
  ]
  // Sunucu alıcısız duyuru yazmaz.
  return items.filter((a) => a.sent > 0)
}

const all = () => (stored ??= seed())

function clean(value: string, min: number, max: number): string {
  const text = value.trim()
  if (text.length < min || text.length > max) throw new ApiError('invalid_input')
  return text
}

export function mockAnnounce(input: AnnouncementInput): AnnounceResult {
  const first = all().find((a) => a.id === input.id)
  if (first) return { sent: first.sent, repeated: true, audience: first.audience }

  const title = clean(input.title, TITLE_MIN, TITLE_MAX)
  const body = clean(input.body, ANNOUNCEMENT_MIN, ANNOUNCEMENT_MAX)
  const companies = readState().companies
  const ids = [...new Set(input.companyIds)]
  const listed = input.audience === 'only' || input.audience === 'except'
  if (listed !== ids.length > 0) throw new ApiError('invalid_input')
  if (ids.some((id) => !companies.some((c) => c.id === id))) throw new ApiError('not_found')

  const to = companies.filter(
    (c) =>
      canReceive(c) &&
      (input.audience === 'all' ||
        (input.audience === 'only' && ids.includes(c.id)) ||
        (input.audience === 'except' && !ids.includes(c.id)) ||
        (input.audience === 'test' && c.isTest === true)),
  )
  if (input.audience === 'only' && to.length < ids.length) {
    throw new ApiError('company_without_owner')
  }
  if (to.length === 0) throw new ApiError('no_recipients')

  all().unshift({
    id: input.id,
    title,
    body,
    createdAt: new Date().toISOString(),
    audience: input.audience,
    companyIds: ids,
    sent: to.length,
    recipients: to.map((c) => ({ companyId: c.id, readAt: null })),
  })
  return { sent: to.length, repeated: false, audience: input.audience }
}

/** Silinmiş firmaların satırları sunucuda da görünmez. */
function living(a: MockAnnouncement) {
  const companies = readState().companies
  return (a.recipients ?? []).flatMap((r) => {
    const company = companies.find((c) => c.id === r.companyId)
    return company ? [{ ...r, companyName: company.name }] : []
  })
}

export function mockAnnouncements(): Announcement[] {
  const companies = readState().companies
  return all().map((a) => {
    const rows = living(a)
    return {
      id: a.id,
      title: a.title,
      body: a.body,
      createdAt: a.createdAt,
      recipientCount: a.sent,
      audience: a.audience,
      companyCount: rows.length || a.sent,
      readCount: a.recipients ? rows.filter((r) => r.readAt !== null).length : null,
      companyNames:
        a.audience === 'only' || a.audience === 'except'
          ? companies
              .filter((c) => a.companyIds.includes(c.id))
              .map((c) => c.name)
              .sort((x, y) => x.localeCompare(y, 'tr'))
          : null,
    }
  })
}

export function mockAnnouncementRecipients(id: string): AnnouncementRecipient[] {
  const found = all().find((a) => a.id === id)
  if (!found) throw new ApiError('not_found')
  return living(found)
    .map((r) => ({
      companyId: r.companyId,
      companyName: r.companyName,
      read: r.readAt !== null,
      readAt: r.readAt,
    }))
    .sort(
      (a, b) => Number(a.read) - Number(b.read) || a.companyName.localeCompare(b.companyName, 'tr'),
    )
}

export function mockDeleteAnnouncement(id: string): void {
  if (!all().some((a) => a.id === id)) throw new ApiError('not_found')
  stored = all().filter((a) => a.id !== id)
}
