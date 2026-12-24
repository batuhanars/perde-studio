import { useQuery } from '@tanstack/vue-query'
import { isLogoDataUri } from '@shared/domain/catalog'
import type { PulledPayload } from '@shared/sync/mapping'
import { api } from '@/lib/api'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { useAuthStore } from '@/stores/auth'

function logoFromPull(payload: PulledPayload): string | null {
  const logo = payload.company_settings?.logo
  return typeof logo === 'string' && isLogoDataUri(logo) ? logo : null
}

/**
 * Firmanın logosu (header avatarı). `useCompanyData` ile aynı sorgu önbelleğini paylaşır, yalnız logoyu seçer:
 * bütün sipariş ağacı header için ikinci kez kurulmaz. Firması olmayan yöneticide sorgu çalışmaz.
 */
export function useShopLogo() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: COMPANY_DATA_KEY,
    queryFn: () => api.companyData.pull(),
    select: logoFromPull,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    enabled: computed(() => Boolean(auth.status?.companyId)),
  })
  return computed(() => (auth.status?.companyId ? (data.value ?? null) : null))
}
