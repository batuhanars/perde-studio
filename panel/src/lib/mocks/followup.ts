import type {
  CompanyNote,
  CompanyNoteInput,
  CompanyUsage,
  CompanyWebDevice,
  DueReminder,
  WebDevicePeople,
} from '@/types/followup'
import { addDays, istanbulToday } from '@/lib/dates'
import { ApiError } from '@/lib/errors'
import { mockCompanies } from './admin'
import { delay } from './delay'

/** Mock modu: `admin_followup` RPC'lerinin bellek içi karşılığı (sayfa yenilenince sıfırlanır). */
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

/** Firma → [son kullanım, son sipariş] kaç gün önce; `null` = hiç. */
const USAGE: Record<string, [number | null, number | null]> = {
  'mock-company-1': [0, 1],
  'mock-company-mock-user-4': [12, 20],
  'mock-company-bitiyor': [1, 2],
  'mock-company-deneme': [4, null],
  'mock-company-bekleyen': [9, 9],
  'mock-company-yeni': [2, null],
}

/** Bitiyor Dekor'da iki kişi, üç açık web oturumu; diğer firmalar boş. */
const WEB_SESSIONS: Record<string, CompanyWebDevice[]> = {
  'mock-company-bitiyor': [
    {
      memberId: 'mock-member-1',
      memberName: 'Can Bitiyor',
      device: 'iphone',
      browser: 'instagram',
      lastSeenAt: daysAgo(0),
    },
    {
      memberId: 'mock-member-1',
      memberName: 'Can Bitiyor',
      device: 'windows',
      browser: 'chrome',
      lastSeenAt: daysAgo(1),
    },
    {
      memberId: 'mock-member-2',
      memberName: 'Ece Çalışan',
      device: 'mac',
      browser: 'safari',
      lastSeenAt: daysAgo(6),
    },
  ],
}

let notes: (CompanyNote & { companyId: string })[] = [
  {
    id: 'mock-note-1',
    companyId: 'mock-company-deneme',
    body: 'Telefonla konuştuk. iPad soruyor, Android tableti yok.\nOcakta tekrar aranacak.',
    remindOn: istanbulToday(),
    doneAt: null,
    createdAt: daysAgo(3),
  },
  {
    id: 'mock-note-2',
    companyId: 'mock-company-deneme',
    body: 'Hoş geldiniz mesajı atıldı.',
    remindOn: null,
    doneAt: null,
    createdAt: daysAgo(6),
  },
  {
    id: 'mock-note-3',
    companyId: 'mock-company-bitiyor',
    body: 'Yıllık pakete geçmeyi düşünüyor.',
    remindOn: addDays(istanbulToday(), 5),
    doneAt: null,
    createdAt: daysAgo(1),
  },
]

export const mockFollowup = {
  async usage(): Promise<CompanyUsage[]> {
    await delay(200)
    return (await mockCompanies('')).map((c) => {
      const [used, order] = USAGE[c.id] ?? [30, 30]
      return {
        companyId: c.id,
        lastUsedAt: used === null ? null : daysAgo(used),
        lastOrderAt: order === null ? null : daysAgo(order),
      }
    })
  },
  async notes(companyId: string): Promise<CompanyNote[]> {
    await delay(200)
    return notes
      .filter((n) => n.companyId === companyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },
  async saveNote(input: CompanyNoteInput): Promise<void> {
    await delay(250)
    const old = notes.find((n) => n.id === input.id)
    const next = {
      ...input,
      body: input.body.trim(),
      doneAt: old && old.remindOn === input.remindOn ? old.doneAt : null,
      createdAt: old?.createdAt ?? new Date().toISOString(),
    }
    notes = [...notes.filter((n) => n.id !== input.id), next]
  },
  async setNoteDone(id: string, done: boolean): Promise<void> {
    await delay(200)
    if (!notes.some((n) => n.id === id)) throw new ApiError('not_found')
    const doneAt = done ? new Date().toISOString() : null
    notes = notes.map((n) => (n.id === id ? { ...n, doneAt } : n))
  },
  async deleteNote(id: string): Promise<void> {
    await delay(200)
    notes = notes.filter((n) => n.id !== id)
  },
  async reminders(): Promise<DueReminder[]> {
    await delay(200)
    const names = new Map((await mockCompanies('')).map((c) => [c.id, c.name]))
    return notes.flatMap((n) =>
      n.remindOn && !n.doneAt && n.remindOn <= istanbulToday()
        ? [
            {
              id: n.id,
              companyId: n.companyId,
              companyName: names.get(n.companyId) ?? '',
              body: n.body,
              remindOn: n.remindOn,
            },
          ]
        : [],
    )
  },
  async signupCount(_since: string): Promise<number> {
    await delay(200)
    return 3
  },
  async webDevices(companyId: string): Promise<CompanyWebDevice[]> {
    await delay(200)
    return WEB_SESSIONS[companyId] ?? []
  },
  async appPeople(): Promise<number> {
    await delay(200)
    return 11
  },
  async webDeviceSummary(): Promise<WebDevicePeople[]> {
    await delay(200)
    return [
      { device: 'iphone', people: 14 },
      { device: 'android_phone', people: 7 },
      { device: 'windows', people: 5 },
      { device: 'mac', people: 1 },
      { device: 'other', people: 1 },
    ]
  },
}
