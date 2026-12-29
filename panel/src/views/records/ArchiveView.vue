<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import { isUnfilteredCustomerList, type CustomerStatusFilter } from '@shared/domain/customerStatus'
import RecordsSearchBar from './components/RecordsSearchBar.vue'
import SearchResults from './components/SearchResults.vue'

const companyData = useCompanyData()
const { canWrite } = useOwnerWrite()
const actions = useRecordActions()
const { messageFor } = useErrorMessage()
const { t } = useI18n()

const query = ref('')
const range = ref<DateRange | null>(null)
const status = ref<CustomerStatusFilter>('all')

const state = computed(() => companyData.data.value)
const result = useArchiveSearch(state, 'archived', query, range, status)

const noFilters = computed(() =>
  isUnfilteredCustomerList({
    query: query.value,
    range: range.value,
    filter: 'all',
    status: status.value,
  }),
)
const filterKey = computed(() => JSON.stringify([query.value, range.value, status.value]))
const emptyMessage = computed(() =>
  noFilters.value ? t('records.archive.empty') : t('records.noMatch'),
)
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('records.archive.title') }}
    </h1>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <Card v-if="result && state" class="gap-0 overflow-hidden p-0">
        <RecordsSearchBar
          class="border-b px-4 py-3"
          v-model:query="query"
          v-model:range="range"
          v-model:status="status"
          show-status
        />
        <!-- Arşivde kart sayacı müşterinin tüm siparişlerini sayar. -->
        <SearchResults
          :result="result"
          :stats-orders="state.orders"
          :empty-message="emptyMessage"
          show-archived-at
          :grouped="noFilters"
          :filter-key="filterKey"
          :actionable="canWrite"
          @restore-customer="actions.unarchiveCustomer"
          @remove-customer="actions.deleteCustomer"
          @restore-order="actions.unarchiveOrder"
          @remove-order="actions.deleteOrder"
        />
      </Card>
    </QueryState>
  </div>
</template>
