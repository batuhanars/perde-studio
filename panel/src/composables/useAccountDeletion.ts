import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { api } from '@/lib/api'

/** Firma sahibinin hesap silme talebi (çalışanda sorgu çalışmaz). */
export function useAccountDeletion() {
  const auth = useAuthStore()
  const queryClient = useQueryClient()
  const isOwner = computed(() => auth.status?.role === 'owner')

  const current = useQuery({
    queryKey: ['deletion', 'current'],
    queryFn: () => api.deletion.current(),
    enabled: isOwner,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['deletion'] })
  const request = useMutation({ mutationFn: () => api.deletion.request(), onSettled: refresh })
  const cancel = useMutation({ mutationFn: () => api.deletion.cancel(), onSettled: refresh })

  return { isOwner, current, request, cancel }
}
