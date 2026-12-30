import { installationJobs } from '@shared/domain/installation'
import type { PersistedState } from '@shared/persistence/buildState'

/** Takvimden montaj (TM1): seçilen müşterinin montaj yazılabilecek işleri ve seçilen iş. Tek iş varsa seçili gelir. */
export function useInstallationEntry(
  source: () => { state: PersistedState | undefined; customerId: string | null },
) {
  const today = useToday()
  const customer = computed(() => {
    const { state, customerId } = source()
    return state?.customers.find((c) => c.id === customerId) ?? null
  })
  const jobs = computed(() => {
    const { state } = source()
    return state && customer.value
      ? installationJobs(state.orders, customer.value, today.value)
      : []
  })
  const chosen = ref<string | null>(null)
  const selected = computed(
    () =>
      jobs.value.find((job) => job.orderId === chosen.value) ??
      (jobs.value.length === 1 ? jobs.value[0]! : null),
  )
  const order = computed(
    () => source().state?.orders.find((o) => o.id === selected.value?.orderId) ?? null,
  )

  return { customer, jobs, selected, order, select: (id: string) => (chosen.value = id) }
}
