import { useQuery } from '@tanstack/vue-query'
import { stateFromPull } from '@shared/sync/pulledState'
import { api } from '@/lib/api'

/** Firmanın bulut verisi (`sync_pull`, tam indirme) → tabletle aynı `PersistedState`. Çıkışta auth store temizler. */
export const COMPANY_DATA_KEY = ['company-data'] as const

export function useCompanyData() {
  return useQuery({
    queryKey: COMPANY_DATA_KEY,
    queryFn: () => api.companyData.pull(),
    select: stateFromPull,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  })
}
