import type {
  AdminSupportPage,
  AdminSupportThread,
  Announcement,
  SupportCreateInput,
  SupportFilter,
  SupportListItem,
  SupportMessage,
  SupportStatus,
  SupportSummary,
  SupportThread,
} from '@/types/support'
import {
  ANNOUNCEMENT_MAX,
  ANNOUNCEMENT_MIN,
  BODY_MAX,
  FIRST_BODY_MIN,
  SUBJECT_MAX,
  SUBJECT_MIN,
  TITLE_MAX,
  TITLE_MIN,
} from '@/types/support'
import { accountState } from '@/lib/account-state'
import { foldTurkish } from '@/lib/cities'
import { ApiError } from '@/lib/errors'
import { ACCOUNT_COMPANIES, ADMIN_EMAILS } from './billing-seed'
import { readState, sessionEmail } from './billing'
import { delay } from './delay'
import { mockAccountStatus } from './handlers'
import { mockAddSupportReplyNotice, mockMarkSupportSeen } from './notifications'

/** Mock modu için destek talepleri: sunucu RPC'lerinin bellek içi karşılığı (sayfa yenilenince sıfırlanır). */
interface MockRequest extends SupportSummary {
  companyId: string
  memberName: string
  messages: SupportMessage[]
}

const HOUR_MS = 60 * 60_000
const DEMO_COMPANY = 'mock-company-1'

const ago = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString()

function seed(
  no: number,
  companyId: string,
  category: MockRequest['category'],
  subject: string,
  status: SupportStatus,
  messages: [SupportMessage['author'], string, number][],
  emailFailed = false,
): MockRequest {
  const list: SupportMessage[] = messages.map(([author, body, hours], i) => ({
    id: `mock-message-${no}-${i}`,
    author,
    body,
    createdAt: ago(hours),
    emailStatus: emailFailed && i === messages.length - 1 ? 'failed' : 'sent',
  }))
  return {
    id: `mock-support-${no}`,
    no,
    companyId,
    memberName: 'Ayşe Yılmaz',
    category,
    subject,
    status,
    createdAt: list[0]!.createdAt,
    lastMessageAt: list.at(-1)!.createdAt,
    messages: list,
  }
}

let requests: MockRequest[] = [
  seed(14, DEMO_COMPANY, 'tablet', 'Ölçü ekranında tül yüksekliği görünmüyor', 'waiting', [
    ['customer', 'Salon penceresinde tül yüksekliğini yazınca ekranda görünmüyor.', 5],
  ]),
  seed(12, DEMO_COMPANY, 'billing', 'Yıllık pakete geçiş', 'answered', [
    ['customer', 'Aylıktan yıllığa geçmek istiyorum, kalan günlerim yanar mı?', 50],
    ['admin', 'Merhaba,\nkalan günleriniz korunur; yıllık süre onun üstüne eklenir.', 30],
  ]),
  seed(9, DEMO_COMPANY, 'suggestion', 'Teklifte logo boyutu', 'closed', [
    ['customer', 'Teklif çıktısında logo biraz daha büyük olabilir mi?', 400],
    ['admin', 'Bir sonraki güncellemede büyütüyoruz.', 390],
    ['customer', 'Teşekkürler.', 380],
  ]),
  seed(10, DEMO_COMPANY, 'panel', 'Muhasebe çıktısında tarih aralığı', 'answered', [
    ['customer', 'Muhasebeciye vereceğim çıktıda tarih aralığı seçebiliyor muyum?', 300],
    ['admin', 'Evet, Muhasebe sayfasının üstündeki tarih düğmelerinden seçebilirsiniz.', 290],
    [
      'customer',
      'Seçtim ama geçen ayın son günü listede yok gibi duruyor. Dün akşam kapora aldığımız bir sipariş vardı, onu hem ekranda hem indirdiğim dosyada aradım, bulamadım. Muhasebeci ayın toplamını istiyor, eksik giderse sonradan düzeltmek zor oluyor. Bir de kart ile alınanlarla nakit alınanları ayrı ayrı görebilmek istiyorum, mümkünse çıktıda da ayrı sütun olsun.\n\nKontrol edebilir misiniz?',
      200,
    ],
    [
      'admin',
      'Ödeme, alındığı tarihe göre listelenir. Sipariş tarihi eski olsa da ödeme günü aralıktaysa görünmesi gerekir.',
      190,
    ],
    [
      'customer',
      'Dosyanın adı şöyle: Muhasebe-Yilmaz-Perde-Evi-2026-11-01-2026-11-30-son-hali-duzeltilmis-kopya-2.xlsx\nhttps://ornek.test/paylasim/muhasebeciyegonderilecekdosyaninbaglantisiboslukicermeyencokuzunbiradres1234567890',
      100,
    ],
    [
      'admin',
      'Dosyayı inceledim: ödeme 1 Aralık 00:10 olarak girilmiş, bu yüzden aralığa girmiyor.',
      60,
    ],
  ]),
  seed(13, 'mock-company-aksoy', 'panel', 'Muhasebe Excel dosyası açılmıyor', 'waiting', [
    ['customer', 'İndirdiğim dosyayı eski bilgisayarımda açamadım.', 20],
  ]),
  seed(
    11,
    'mock-company-bitiyor',
    'other',
    'İkinci tablet ekleme',
    'answered',
    [
      ['customer', 'Dükkana ikinci bir tablet alsak aynı hesapla girer miyiz?', 100],
      ['admin', 'Evet, aynı e-posta ve parolayla girebilirsiniz.', 96],
    ],
    true,
  ),
]
let nextNo = 15
let nextMessage = 0

const byLast = (a: MockRequest, b: MockRequest) => b.lastMessageAt.localeCompare(a.lastMessageAt)

function toSummary(r: MockRequest): SupportSummary {
  const { id, no, category, subject, status, createdAt, lastMessageAt } = r
  return { id, no, category, subject, status, createdAt, lastMessageAt }
}

function toListItem(r: MockRequest): SupportListItem {
  const last = r.messages.at(-1)
  return {
    ...toSummary(r),
    messageCount: r.messages.length,
    lastAuthor: last?.author ?? null,
    lastBody: (last?.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
  }
}

function clean(value: string, min: number, max: number): string {
  const text = value.trim()
  if (text.length < min || text.length > max) throw new ApiError('invalid_input')
  return text
}

/** Oturumdaki firma; pasif üye ve firmasız kullanıcı sunucudaki gibi reddedilir. */
async function company(): Promise<{ id: string; memberName: string }> {
  const status = await mockAccountStatus()
  if (!status || !status.active) throw new ApiError('forbidden')
  const email = sessionEmail()
  const id = (email && ACCOUNT_COMPANIES[email]) || status.companyId
  return { id, memberName: status.fullName }
}

async function own(id: string): Promise<MockRequest> {
  const { id: companyId } = await company()
  const found = requests.find((r) => r.id === id && r.companyId === companyId)
  if (!found) throw new ApiError('not_found')
  return found
}

async function asAdmin(id?: string): Promise<MockRequest | undefined> {
  await delay(200)
  const email = sessionEmail()
  if (!email || !ADMIN_EMAILS.has(email)) throw new ApiError('forbidden')
  if (id === undefined) return undefined
  const found = requests.find((r) => r.id === id)
  if (!found) throw new ApiError('not_found')
  return found
}

function append(request: MockRequest, author: SupportMessage['author'], body: string): void {
  const createdAt = new Date().toISOString()
  nextMessage += 1
  requests = requests.map((r) =>
    r.id === request.id
      ? {
          ...r,
          status: author === 'admin' ? 'answered' : 'waiting',
          lastMessageAt: createdAt,
          messages: [
            ...r.messages,
            { id: `mock-new-${nextMessage}`, author, body, createdAt, emailStatus: 'pending' },
          ],
        }
      : r,
  )
}

const setClosed = (id: string) => {
  requests = requests.map((r) => (r.id === id ? { ...r, status: 'closed' } : r))
}

const firmThread = (r: MockRequest): SupportThread => ({
  ...toSummary(r),
  messages: r.messages.map((m) => ({ ...m, emailStatus: null })),
})

export const mockSupport = {
  async list(): Promise<SupportListItem[]> {
    const { id } = await company()
    return requests
      .filter((r) => r.companyId === id)
      .sort(byLast)
      .map(toListItem)
  },
  async get(id: string): Promise<SupportThread> {
    return firmThread(await own(id))
  },
  async create(input: SupportCreateInput): Promise<string> {
    const current = await company()
    const subject = clean(input.subject, SUBJECT_MIN, SUBJECT_MAX)
    const body = clean(input.body, FIRST_BODY_MIN, BODY_MAX)
    const request = seed(nextNo, current.id, input.category, subject, 'waiting', [
      ['customer', body, 0],
    ])
    nextNo += 1
    requests = [...requests, { ...request, memberName: current.memberName }]
    return request.id
  },
  async reply(id: string, body: string): Promise<void> {
    const request = await own(id)
    append(request, 'customer', clean(body, 1, BODY_MAX))
  },
  async close(id: string): Promise<void> {
    await own(id)
    setClosed(id)
  },
  async markSeen(id: string): Promise<void> {
    await own(id)
    mockMarkSupportSeen(id)
  },
}

const PAGE_SIZE = 50

let announcements: Announcement[] = [
  {
    id: 'mock-announcement-1',
    title: 'Yeni: ürün takibi',
    body: 'Sipariş ettiğiniz ürünleri artık tek tek işaretleyebilirsiniz.',
    createdAt: ago(48),
    recipientCount: 6,
  },
]

export const mockAdminSupport = {
  async list(status: SupportFilter, page: number, search: string): Promise<AdminSupportPage> {
    await asAdmin()
    const wanted = status === 'open' ? 'waiting' : status === 'all' ? null : status
    const companies = readState().companies
    const nameOf = (r: MockRequest) => companies.find((c) => c.id === r.companyId)?.name ?? null
    const query = foldTurkish(search.trim())
    const matched = requests.filter((r) =>
      [`#${r.no}`, r.subject, nameOf(r) ?? '', ...r.messages.map((m) => m.body)].some((text) =>
        foldTurkish(text).includes(query),
      ),
    )
    const count = (value: SupportStatus) => matched.filter((r) => r.status === value).length
    const rows = matched
      .filter((r) => wanted === null || r.status === wanted)
      .sort((a, b) => {
        const waiting = Number(b.status === 'waiting') - Number(a.status === 'waiting')
        if (waiting !== 0) return waiting
        return a.status === 'waiting' ? byLast(b, a) : byLast(a, b)
      })
    return {
      total: rows.length,
      page,
      pageSize: PAGE_SIZE,
      counts: {
        open: count('waiting'),
        answered: count('answered'),
        closed: count('closed'),
        all: matched.length,
      },
      items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => ({
        ...toListItem(r),
        companyId: r.companyId,
        companyName: nameOf(r),
      })),
    }
  },
  async waitingCount(): Promise<number> {
    await asAdmin()
    return requests.filter((r) => r.status === 'waiting').length
  },
  async get(id: string): Promise<AdminSupportThread> {
    const r = (await asAdmin(id))!
    const c = readState().companies.find((x) => x.id === r.companyId)
    return {
      ...toSummary(r),
      messages: r.messages,
      memberName: r.memberName,
      company: {
        id: r.companyId,
        name: c?.name ?? null,
        ownerName: c?.ownerName ?? null,
        ownerEmail: c?.ownerEmail ?? null,
        ownerPhone: c?.ownerPhone ?? null,
        planCode: c?.planCode ?? 'trial',
        subscriptionEndsOn: c?.endsOn ?? '2027-01-01',
        accountState: c ? accountState(c.endsOn) : 'active',
      },
      device: {
        appVersion: '1.0.22',
        appBuild: 23,
        deviceModel: 'samsung SM-X210',
        lastSeenAt: ago(3),
      },
    }
  },
  async reply(id: string, body: string): Promise<void> {
    const r = (await asAdmin(id))!
    append(r, 'admin', clean(body, 1, BODY_MAX))
    // Mock bildirim listesi tek firmalık (demo).
    if (r.companyId === DEMO_COMPANY) mockAddSupportReplyNotice(r.id, r.subject)
  },
  async close(id: string): Promise<void> {
    await asAdmin(id)
    setClosed(id)
  },
  async announce(title: string, body: string): Promise<number> {
    await asAdmin()
    const count = readState().companies.length
    announcements = [
      {
        id: `mock-announcement-${announcements.length + 1}-${Date.now()}`,
        title: clean(title, TITLE_MIN, TITLE_MAX),
        body: clean(body, ANNOUNCEMENT_MIN, ANNOUNCEMENT_MAX),
        createdAt: new Date().toISOString(),
        recipientCount: count,
      },
      ...announcements,
    ]
    return count
  },
  async announcements(): Promise<Announcement[]> {
    await asAdmin()
    return announcements
  },
  async deleteAnnouncement(id: string): Promise<void> {
    await asAdmin()
    if (!announcements.some((a) => a.id === id)) throw new ApiError('not_found')
    announcements = announcements.filter((a) => a.id !== id)
  },
}
