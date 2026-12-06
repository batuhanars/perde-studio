import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { PaymentStatus } from '@/types/api'
import { api } from '@/lib/api'

const PENDING_POLL_MS = 60_000

/** Yönetici ödeme bildirimleri listesi; `status` değişince yeniden yüklenir. */
export function useAdminNotices(status: Ref<PaymentStatus | 'all'>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'notices', status.value]),
    queryFn: () => api.admin.notices(status.value),
  })
}

/** Sol menü rozeti: bekleyen bildirim sayısı (dakikada bir tazelenir). */
export function usePendingPaymentCount() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: ['admin', 'notices', 'pending'],
    queryFn: () => api.admin.notices('pending'),
    enabled: computed(() => auth.isSystemAdmin),
    refetchInterval: PENDING_POLL_MS,
  })
  return computed(() => data.value?.length ?? 0)
}

/** Onay ve red: liste, firma listesi ve rozet birlikte tazelenir. */
export function useAdminPaymentDecisions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] })
  const approve = useMutation({
    mutationFn: (id: string) => api.admin.approve(id),
    onSettled: refresh,
  })
  const reject = useMutation({
    mutationFn: (v: { id: string; note: string }) => api.admin.reject(v.id, v.note),
    onSettled: refresh,
  })
  return { approve, reject }
}
