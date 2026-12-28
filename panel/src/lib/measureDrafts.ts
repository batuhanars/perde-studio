import type { Order } from '@shared/domain/order'

/**
 * Gönderilmemiş telefon ölçüsü: internet yokken yazılanlar cihazda durur (sekme kapansa da). Sunucuya yalnız `base` ile
 * `draft` arasındaki fark gider. Kayıt kullanıcı ve sipariş başınadır; Çıkış Yap'ta hepsi silinir.
 */
export interface MeasureDraft {
  /** Sunucunun son bildiğimiz hâli. */
  base: Order
  draft: Order
  savedAt: string
}

const PREFIX = 'perde.measureDraft.'
const keyOf = (userId: string, orderId: string): string => `${PREFIX}${userId}.${orderId}`

/** Depo değişince artar; bekleyen ölçü uyarıları buna bağlıdır. */
export const measureDraftsVersion = ref(0)

export function readMeasureDraft(userId: string, orderId: string): MeasureDraft | null {
  try {
    const raw = localStorage.getItem(keyOf(userId, orderId))
    if (raw === null) return null
    const parsed = JSON.parse(raw) as Partial<MeasureDraft>
    const valid =
      parsed.base?.id === orderId &&
      parsed.draft?.id === orderId &&
      Array.isArray(parsed.base.rooms) &&
      Array.isArray(parsed.draft.rooms)
    return valid ? (parsed as MeasureDraft) : null
  } catch {
    return null
  }
}

/** `false`: cihazda yer yok ya da depo kapalı; çağıran kullanıcıyı uyarır. */
export function saveMeasureDraft(userId: string, base: Order, draft: Order): boolean {
  try {
    const key = keyOf(userId, draft.id)
    const isNew = localStorage.getItem(key) === null
    const record: MeasureDraft = { base, draft, savedAt: new Date().toISOString() }
    localStorage.setItem(key, JSON.stringify(record))
    if (isNew) measureDraftsVersion.value += 1
    return true
  } catch {
    return false
  }
}

export function removeMeasureDraft(userId: string, orderId: string): void {
  try {
    const key = keyOf(userId, orderId)
    if (localStorage.getItem(key) === null) return
    localStorage.removeItem(key)
    measureDraftsVersion.value += 1
  } catch {
    // Depo kapalı: silinecek bir şey yok.
  }
}

function keysWith(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix))
  } catch {
    return []
  }
}

/** Kullanıcının gönderilmemiş ölçüsü olan siparişleri. */
export function measureDraftOrderIds(userId: string): string[] {
  const prefix = keyOf(userId, '')
  return keysWith(prefix).map((key) => key.slice(prefix.length))
}

/** Çıkış Yap: paylaşılan telefonda müşteri verisi kalmasın. */
export function clearMeasureDrafts(): void {
  for (const key of keysWith(PREFIX)) localStorage.removeItem(key)
  measureDraftsVersion.value += 1
}
