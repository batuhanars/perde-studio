import { newId } from '@shared/lib/id'

const STORAGE_KEY = 'perde-panel-client-id'

let fallback: string | null = null

/**
 * Bu tarayıcı sekmesinin istemci kimliği (Web D1 §3a): `sessionStorage`da bir UUID. Sekme başına ayrıdır
 * (iki sekme birbirinin tutuşunu ezemez); sekme kapanınca kimlik de gider, tutuşu 30 dk sonra düşer.
 * Depo kullanılamazsa (gizli mod kısıtı) sayfa ömrü boyunca bellekte tutulur.
 */
export function getPanelClientId(): string {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY)
    if (stored) return stored
    const created = newId()
    sessionStorage.setItem(STORAGE_KEY, created)
    return created
  } catch {
    fallback ??= newId()
    return fallback
  }
}
