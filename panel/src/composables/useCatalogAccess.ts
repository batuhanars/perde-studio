import { useAuthStore } from '@/stores/auth'

/**
 * Katalog yazma kapısı (Web D8): katalogu yalnız yönetici (`owner`) değiştirir (sunucu kuralı), salt okunur
 * aboneliğe de yazılmaz. Arayüz bu durumlarda yazma düğmelerini göstermez; sunucu zaten reddeder.
 */
export function useCatalogAccess() {
  const auth = useAuthStore()
  const canWrite = computed(
    () => auth.status?.role === 'owner' && auth.isActive && auth.usage?.status !== 'read_only',
  )
  return { canWrite }
}
