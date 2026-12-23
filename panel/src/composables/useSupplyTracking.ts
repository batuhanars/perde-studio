import { filterSupply, type SupplyFilter } from '@shared/domain/supplyFilter'
import { supplyTracking, type PendingSupplyStatus } from '@shared/domain/supplyTracking'
import { useCompanyData } from '@/composables/useCompanyData'
import { istanbulToday } from '@/lib/dates'

const STATUSES: readonly PendingSupplyStatus[] = ['not_ordered', 'ordered', 'in_production']

/**
 * Ürün Takibi listesi: hesap ve süzgeç `shared/`dan (tabletle aynı), süzgeçler adres çubuğunda durur
 * (liste sayfası ve yazdırma sayfası aynı sorguyu okur).
 */
export function useSupplyTracking() {
  const route = useRoute()
  const router = useRouter()
  const companyData = useCompanyData()

  const text = (key: string): string => {
    const value = route.query[key]
    return typeof value === 'string' ? value : ''
  }
  const filter = computed<SupplyFilter>(() => ({
    status: STATUSES.find((status) => status === text('status')) ?? null,
    group: text('brand') || null,
    query: text('q'),
    urgentOnly: text('urgent') === '1',
  }))
  const includeOpen = computed(() => text('open') === '1')

  /** Süzgeci adrese yazar; `null` ya da boş değer parametreyi siler. */
  function setFilter(patch: Record<string, string | null>): void {
    const query = { ...route.query, ...patch }
    for (const [key, value] of Object.entries(query)) if (!value) delete query[key]
    void router.replace({ query })
  }

  const state = computed(() => companyData.data.value)
  // Veri her yenilendiğinde gün de yeniden okunur (gece yarısını geçen açık sekme).
  const today = computed(() => (companyData.dataUpdatedAt.value, istanbulToday()))
  const tracking = computed(() =>
    state.value
      ? supplyTracking({
          orders: state.value.orders,
          customers: state.value.customers,
          fabrics: state.value.fabrics,
          pleatTypes: state.value.pleatTypes,
          variants: state.value.productVariants,
          brands: state.value.brands,
          reminderDays: state.value.settings.deliveryReminderDays,
          today: today.value,
          includeOpenUnordered: includeOpen.value,
        })
      : null,
  )
  const filtered = computed(() =>
    tracking.value ? filterSupply(tracking.value, filter.value) : null,
  )

  return { companyData, state, tracking, filtered, filter, includeOpen, setFilter, today }
}
