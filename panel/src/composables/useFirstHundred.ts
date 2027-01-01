import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'

/** Firma "İlk 100" rozetli mi (firması olmayan yöneticide istek atılmaz). */
export function useFirstHundred() {
  const { status } = storeToRefs(useAuthStore())
  const query = useQuery({
    queryKey: ['billing', 'first-hundred'],
    queryFn: () => api.billing.isFirstHundred(),
    enabled: () => status.value !== null,
  })
  return computed(() => status.value !== null && query.data.value === true)
}
