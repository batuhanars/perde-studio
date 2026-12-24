import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { LogFilter } from '@/types/logs'
import { api } from '@/lib/api'

export const ADMIN_LOGS_KEY = ['admin', 'logs'] as const

export function useActivityLog(filter: Ref<LogFilter>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_LOGS_KEY, 'activity', filter.value]),
    queryFn: () => api.logs.activity(filter.value),
    enabled,
    refetchOnMount: 'always',
  })
}

export function useErrorLog(filter: Ref<LogFilter>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_LOGS_KEY, 'errors', filter.value]),
    queryFn: () => api.logs.errors(filter.value),
    enabled,
    refetchOnMount: 'always',
  })
}

export function useResolveError() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.logs.resolveError(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ADMIN_LOGS_KEY }),
  })
}
