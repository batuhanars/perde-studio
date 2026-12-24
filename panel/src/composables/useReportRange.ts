import type { DateRange } from '@shared/domain/archiveSearch'
import { rangeFromQuery } from '@/lib/accounting'
import { istanbulToday } from '@/lib/dates'

/** Rapor aralığı adres çubuğunda (`?from&to`): geri dönünce, yazdırma sayfasında ve sayfanın her parçasında aynı. */
export function useReportRange() {
  const route = useRoute()
  const router = useRouter()
  const companyData = useCompanyData()
  // Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
  const today = computed(() => (companyData.data.value, istanbulToday()))
  const range = computed<DateRange>({
    get: () => rangeFromQuery(route.query, today.value),
    set: (value) => void router.replace({ query: { ...route.query, ...value } }),
  })
  return { today, range }
}
