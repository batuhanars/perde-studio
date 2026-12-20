import {
  editBackupKey,
  editBackupKeyPrefix,
  parseEditBackup,
  serializeEditBackup,
  type EditBackup,
} from '@shared/domain/editBackup'

/**
 * Ölçü taslağı yedeğinin `localStorage` yapıştırıcısı (Web D7b): biçim ve doğrulama `shared/domain/editBackup.ts`te.
 * Depo kapalı ya da dolu olabilir; yedek en iyi çabadır, hata uygulamayı durdurmaz.
 */
export function readEditBackup(
  userId: string,
  companyId: string,
  orderId: string,
): EditBackup | null {
  try {
    return parseEditBackup(localStorage.getItem(editBackupKey(userId, companyId, orderId)))
  } catch {
    return null
  }
}

export function writeEditBackup(backup: Omit<EditBackup, 'version'>): void {
  try {
    localStorage.setItem(
      editBackupKey(backup.userId, backup.companyId, backup.orderId),
      serializeEditBackup(backup),
    )
  } catch {
    // Depo dolu ya da kapalı: yedek yazılamaz, düzenleme sürer.
  }
}

export function removeEditBackup(userId: string, companyId: string, orderId: string): void {
  try {
    localStorage.removeItem(editBackupKey(userId, companyId, orderId))
  } catch {
    // Depo kapalı: silinecek bir şey yok.
  }
}

/** Çıkış Yap: o kullanıcının tüm ölçü yedekleri silinir (paylaşılan bilgisayarda müşteri verisi kalmasın). */
export function clearEditBackupsOf(userId: string): void {
  try {
    const prefix = editBackupKeyPrefix(userId)
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key !== null && key.startsWith(prefix)) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // Depo kapalı: silinecek bir şey yok.
  }
}
