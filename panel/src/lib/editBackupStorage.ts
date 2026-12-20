/**
 * Eski ölçü taslağı yedeği temizliği (Web D7e): D7'de ölçü taslağı `perde.editBackup.<kullanıcı>.…` anahtarlarıyla tarayıcıya
 * yedeklenirdi; D7e ile yedek kalktı (her değişiklik kendiliğinden kaydedilir). Kullanıcıların tarayıcısında kalmış olabilecek
 * bu anahtarlar Çıkış Yap'ta bir kez silinir (paylaşılan bilgisayarda müşteri verisi kalmasın). Başka iz kalmaz.
 */
const LEGACY_PREFIX = 'perde.editBackup.'

export function clearLegacyEditBackups(): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key !== null && key.startsWith(LEGACY_PREFIX)) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // Depo kapalı: silinecek bir şey yok.
  }
}
