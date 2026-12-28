import { istanbulToday } from '@/lib/dates'

/** Bugünün İstanbul günü; firma verisi her yenilendiğinde yeniden okunur (gece yarısını geçen açık sayfa). */
export function useToday() {
  const companyData = useCompanyData()
  return computed(() => (companyData.data.value, istanbulToday()))
}
