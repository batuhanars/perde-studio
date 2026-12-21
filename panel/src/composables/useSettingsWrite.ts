import { canWriteSettings } from '@/lib/account'
import { useAuthStore } from '@/stores/auth'

/**
 * Ayar yazma kapısı (Web D10a): firma ayarını yalnız yönetici (`owner`) yazar ve üye pasif olmamalı. Katalog ve kayıt
 * işlemlerinin kapısından (`useOwnerWrite`) farkı: abonelik süresi dolmuş (salt okunur) hesap da yazabilir, çünkü
 * sunucu ayar tablolarını abonelik kapısından muaf tutar. Kural tek yerde: `canWriteSettings`.
 */
export function useSettingsWrite() {
  const auth = useAuthStore()
  const canWrite = computed(() => canWriteSettings(auth.status))
  return { canWrite }
}
