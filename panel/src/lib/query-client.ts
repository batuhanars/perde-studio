import { MutationCache, QueryCache, QueryClient } from '@tanstack/vue-query'
import { reportError } from '@/lib/errorReport'

export const queryClient = new QueryClient({
  // Yalnız beklenmeyen hatalar kaydedilir (süzme `reportError` içinde).
  queryCache: new QueryCache({ onError: (error) => reportError(error) }),
  mutationCache: new MutationCache({ onError: (error) => reportError(error) }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})
