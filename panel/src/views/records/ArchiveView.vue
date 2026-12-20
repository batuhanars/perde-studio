<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import RecordsSearchBar from './components/RecordsSearchBar.vue'
import SearchResults from './components/SearchResults.vue'

const companyData = useCompanyData()
const { canWrite } = useOwnerWrite()
const actions = useRecordActions()
const { messageFor } = useErrorMessage()
const { t } = useI18n()

const query = ref('')
const range = ref<DateRange | null>(null)

const state = computed(() => companyData.data.value)
const result = useArchiveSearch(state, 'archived', query, range)

const noFilters = computed(() => query.value.trim() === '' && range.value === null)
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
      <div v-if="result && state" class="space-y-6">
        <RecordsSearchBar v-model:query="query" v-model:range="range" />
        <AlertMessage v-if="actions.error.value" variant="error">
          {{ actions.error.value }}
        </AlertMessage>
        <!-- Arşivde kart sayacı müşterinin tüm siparişlerini sayar. -->
        <SearchResults
          :result="result"
          :stats-orders="state.orders"
          :empty-message="emptyMessage"
          show-archived-at
          :actionable="canWrite"
          @restore-customer="actions.unarchiveCustomer"
          @remove-customer="actions.deleteCustomer"
          @restore-order="actions.unarchiveOrder"
          @remove-order="actions.deleteOrder"
        />
      </div>
    </QueryState>
  </div>
</template>
