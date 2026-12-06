import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { api } from '@/lib/api'

const PENDING_POLL_MS = 60_000

/** Yönetici silme talepleri listesi; `status` değişince yeniden yüklenir. */
export function useAdminDeletions(status: Ref<'pending' | 'all'>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'deletions', status.value]),
    queryFn: () => api.admin.deletions(status.value),
  })
}

/** Sol menü rozeti: bekleyen silme talebi sayısı (dakikada bir tazelenir). */
export function usePendingDeletionCount() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: ['admin', 'deletions', 'pending'],
    queryFn: () => api.admin.deletions('pending'),
    enabled: computed(() => auth.isSystemAdmin),
    refetchInterval: PENDING_POLL_MS,
  })
  return computed(() => data.value?.length ?? 0)
}

/** Silme: talepler, firma listeleri ve rozet birlikte tazelenir. */
export function useCompleteDeletion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.admin.completeDeletion(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })
}
