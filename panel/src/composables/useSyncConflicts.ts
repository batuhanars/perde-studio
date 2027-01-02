import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { parseSyncConflicts } from '@shared/sync/conflicts'
import type { PulledPayload } from '@shared/sync/mapping'
import { api } from '@/lib/api'
import { COMPANY_DATA_KEY, companyQueryOptions } from '@/composables/useCompanyData'

const conflictsOf = (payload: PulledPayload) => parseSyncConflicts(payload.conflicts)

/** Cevap bekleyen silme soruları (firma verisiyle birlikte gelir, ayrı istek yok) ve cevabı. */
export function useSyncConflicts() {
  const queryClient = useQueryClient()
  const query = useQuery({ ...companyQueryOptions, select: conflictsOf })
  const resolve = useMutation({
    networkMode: 'always',
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      api.companyData.resolveConflict(id, remove),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY }),
  })
  return { conflicts: computed(() => query.data.value ?? []), resolve }
}
