import { useQuery } from '@tanstack/vue-query'
import { api } from '@/lib/api'

/** Firma "İlk 100" rozetli mi (`usePayments` ile aynı sorgu; firması olmayan yöneticide istek atılmaz). */
export function useFirstHundred() {
  const { status } = storeToRefs(useAuthStore())
  const billing = useQuery({
    queryKey: ['billing', 'info'],
    queryFn: () => api.billing.info(),
    enabled: () => status.value !== null,
  })
  return computed(() => status.value !== null && billing.data.value?.isFirstHundred === true)
}
