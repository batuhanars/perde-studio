import { useQuery } from '@tanstack/vue-query'
import { stateFromPull } from '@shared/sync/pulledState'
import { api } from '@/lib/api'

/** Firmanın bulut verisi (`sync_pull`, tam indirme) → tabletle aynı `PersistedState`. Çıkışta auth store temizler. */
export const COMPANY_DATA_KEY = ['company-data'] as const

let lastPullStartedAt = 0

/** Eldeki verinin sunucudan İSTENDİĞİ an (ms): bu andan sonra yazılanları içermeyebilir. */
export function companyPullStartedAt(): number {
  return lastPullStartedAt
}

export const companyQueryOptions = {
  queryKey: COMPANY_DATA_KEY,
  queryFn: async () => {
    const startedAt = Date.now()
    const pulled = await api.companyData.pull()
    lastPullStartedAt = startedAt
    return pulled
  },
  staleTime: 60_000,
  refetchOnWindowFocus: true,
} as const

export function useCompanyData() {
  return useQuery({ ...companyQueryOptions, select: stateFromPull })
}
