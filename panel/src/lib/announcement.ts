/** Duyuru alıcılarının panel tarafındaki hesabı; kesin sayıyı gönderim yanıtı verir. */
import type { AnnouncementAudience, AnnouncementInput } from '@/types/support'
import type { AdminCompanyRow } from '@/types/api'

/** Sahibi olmayan firma duyuru alamaz. Sahibin pasif olması firma listesinden anlaşılmaz. */
export function canReceive(company: AdminCompanyRow): boolean {
  return company.ownerName !== null || company.ownerEmail !== null
}

export function recipientsFor(
  audience: AnnouncementAudience,
  selected: readonly string[],
  companies: readonly AdminCompanyRow[],
): AdminCompanyRow[] {
  const picked = new Set(selected)
  return companies.filter((c) => {
    if (!canReceive(c)) return false
    if (audience === 'only') return picked.has(c.id)
    if (audience === 'except') return !picked.has(c.id)
    return audience === 'all' || c.isTest
  })
}

export type AnnouncementDraft = Omit<AnnouncementInput, 'id'>

/**
 * Gönderim kimlikleri: cevabı alınamamış bir istek, metin, alıcı türü ve liste birebir aynıyken aynı kimlikle
 * yeniden denenir (ikinci kez gitmez). Bunlardan biri değişirse ya da sunucu cevap verdiyse yeni kimlik üretilir.
 */
export function createSendIds(newId: () => string = () => crypto.randomUUID()) {
  const unanswered = new Map<string, string>()
  const key = (d: AnnouncementDraft) =>
    JSON.stringify([d.title, d.body, d.audience, [...d.companyIds].sort()])
  return {
    idFor(draft: AnnouncementDraft): string {
      const id = unanswered.get(key(draft)) ?? newId()
      unanswered.set(key(draft), id)
      return id
    },
    answered(draft: AnnouncementDraft): void {
      unanswered.delete(key(draft))
    },
  }
}

const UNITS = ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u']
const TENS = ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı']

/** Sayının iyelik eki: "7'si", "3'ü", "20'si". */
export function possessive(n: number): string {
  const suffix = n % 10 ? UNITS[n % 10] : n % 100 ? TENS[(n % 100) / 10] : n ? 'ü' : 'ı'
  return `${n}'${suffix}`
}
