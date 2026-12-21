import { useAuthStore } from '@/stores/auth'

/**
 * Ayar yazma kapısı (Web D10a): firma ayarını yalnız yönetici (`owner`) yazar ve hesap aktif olmalı. Katalog ve kayıt
 * işlemlerinin kapısından (`useOwnerWrite`) farkı: salt okunur (abonelik süresi dolmuş) hesap da yazabilir, çünkü
 * sunucu ayar tablolarını abonelik kapısından muaf tutar. Tek kural tek yerde.
 */
export function useSettingsWrite() {
  const auth = useAuthStore()
  const canWrite = computed(() => auth.status?.role === 'owner' && auth.isActive)
  return { canWrite }
}
