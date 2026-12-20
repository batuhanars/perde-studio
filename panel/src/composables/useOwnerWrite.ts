import { useAuthStore } from '@/stores/auth'

/**
 * Yönetici yazma kapısı (Web D8, D9): katalogu ve kayıt işlemlerini (arşivle, arşivden çıkar, sil) yalnız yönetici
 * (`owner`) yapar; salt okunur aboneliğe de yazılmaz. Arayüz bu durumlarda düğmeleri göstermez. Tek kural tek yerde.
 */
export function useOwnerWrite() {
  const auth = useAuthStore()
  const canWrite = computed(
    () => auth.status?.role === 'owner' && auth.isActive && auth.usage?.status !== 'read_only',
  )
  return { canWrite }
}
