<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import {
  activeCustomers,
  emptyCustomersMessage,
  type CustomerFilter,
} from '@shared/domain/customer'
import { activeOrders } from '@shared/domain/order'
import RecordsSearchBar from './components/RecordsSearchBar.vue'
import SearchResults from './components/SearchResults.vue'

const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { t } = useI18n()

const query = ref('')
const filter = ref<CustomerFilter>('all')
const range = ref<DateRange | null>(null)

const state = computed(() => companyData.data.value)
const result = useArchiveSearch(state, filter, query, range)

// Kayıt hiç yok ↔ hepsi arşivli: iki ayrı metin (tabletteki `emptyCustomersMessage`).
const emptyMessage = computed(() =>
  state.value
    ? emptyCustomersMessage(
        state.value.customers.length,
        activeCustomers(state.value.customers).length,
      )
    : null,
)
const statsOrders = computed(() => activeOrders(state.value?.orders ?? []))
const noFilters = computed(() => query.value.trim() === '' && range.value === null)
const resultEmptyMessage = computed(() =>
  emptyMessage.value !== null && noFilters.value ? emptyMessage.value : t('records.noMatch'),
)
</script>

<template>
  <div class="mx-auto w-full max-w-6xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">
      {{ $t('records.customers.title') }}
    </h1>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <p v-if="emptyMessage !== null" class="text-muted-foreground text-sm">{{ emptyMessage }}</p>
      <div v-else-if="result" class="space-y-6">
        <RecordsSearchBar
          v-model:query="query"
          v-model:filter="filter"
          v-model:range="range"
          show-filter
        />
        <SearchResults
          :result="result"
          :stats-orders="statsOrders"
          :empty-message="resultEmptyMessage"
        />
      </div>
    </QueryState>
  </div>
</template>
