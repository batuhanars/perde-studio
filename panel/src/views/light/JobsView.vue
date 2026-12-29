<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import {
  CUSTOMER_STATUS_FILTERS,
  matchesOrderStatus,
  type CustomerStatusFilter,
  groupJobs,
} from '@shared/domain/customerStatus'
import { useArchiveSearch } from '@/composables/useArchiveSearch'
import JobGroups from './components/JobGroups.vue'
import JobRow from './components/JobRow.vue'
import LightHeader from './components/LightHeader.vue'
import NewJobButton from './components/NewJobButton.vue'

/** Bütün tarihler: aralık verilince `searchArchive` eşleşen her işi satır olarak döner (yeniden eskiye). */
const ALL_DATES: DateRange = { from: '0000-01-01', to: '9999-12-31' }

/** İşler: arama + durum çipi. İkisi de adreste (`?q&status`), işten geri dönünce durur. */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const fromQuery = (value: unknown): string => (typeof value === 'string' ? value : '')
const statusFromQuery = (value: unknown): CustomerStatusFilter =>
  CUSTOMER_STATUS_FILTERS.find((f) => f.value === value)?.value ?? 'all'

const query = ref(fromQuery(route.query.q))
const status = ref(statusFromQuery(route.query.status))
watch([query, status], () => {
  void router.replace({
    query: {
      q: query.value || undefined,
      status: status.value === 'all' ? undefined : status.value,
    },
  })
})
// Sekmeye yeniden basınca (adres sorgusuz) alanlar da sıfırlanır.
watch(
  () => [route.query.q, route.query.status],
  ([q, chip]) => {
    query.value = fromQuery(q)
    status.value = statusFromQuery(chip)
  },
)

const result = useArchiveSearch(
  computed(() => companyData.data.value),
  'all',
  query,
  ref(ALL_DATES),
)
const rows = computed(() =>
  (result.value?.orders ?? []).filter((row) => matchesOrderStatus(row.order, status.value)),
)
const { page, pageCount, visible } = usePagedList(rows, [query, status])
const { canWrite } = useOwnerWrite()
const emptyText = computed(() => {
  if (query.value.trim() !== '' || status.value !== 'all') return t('light.jobs.empty')
  return t(canWrite.value ? 'light.jobs.none' : 'light.jobs.noneReadOnly')
})
// Arama da süzgeç de yokken durum grupları; grup uzunsa sayfa yerine "Daha Fazla Göster".
const groups = computed(() =>
  query.value.trim() === '' && status.value === 'all' ? groupJobs(rows.value) : null,
)
</script>

<template>
  <div>
    <LightHeader :title="t('light.tabs.jobs')" />
    <div class="space-y-3 p-4 [&_button]:min-h-11">
      <Input
        v-model="query"
        type="search"
        class="h-11"
        autocomplete="off"
        :placeholder="t('light.jobs.search')"
        :aria-label="t('light.jobs.search')"
      />
      <!-- Ürünler'deki gibi: tek satır, ekran kenarına kadar yana kayar. -->
      <div class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1">
        <Button
          v-for="filter in CUSTOMER_STATUS_FILTERS"
          :key="filter.value"
          :variant="status === filter.value ? 'default' : 'outline'"
          class="h-11 shrink-0 rounded-full px-4"
          :aria-pressed="status === filter.value"
          @click="status = filter.value"
        >
          {{ filter.label }}
        </Button>
      </div>

      <NewJobButton />

      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <EmptyState v-if="rows.length === 0" :text="emptyText" />
        <JobGroups v-else-if="groups" :groups="groups" />
        <div v-else data-paged-list>
          <JobRow
            v-for="row in visible"
            :key="row.order.id"
            :order="row.order"
            :customer-name="row.customer?.name ?? '—'"
          />
          <ListPager v-model:page="page" :page-count="pageCount" />
        </div>
      </QueryState>
    </div>
  </div>
</template>
