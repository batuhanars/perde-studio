<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import type { DateRange } from '@shared/domain/archiveSearch'
import { activeCustomers, emptyCustomersMessage } from '@shared/domain/customer'
import { isUnfilteredCustomerList, type CustomerStatusFilter } from '@shared/domain/customerStatus'
import { activeOrders } from '@shared/domain/order'
import CustomerFormSheet from './components/CustomerFormSheet.vue'
import RecordsSearchBar from './components/RecordsSearchBar.vue'
import SearchResults from './components/SearchResults.vue'

const companyData = useCompanyData()
const router = useRouter()
const { canWrite } = useOwnerWrite()
const actions = useRecordActions()
const { messageFor } = useErrorMessage()
const { t } = useI18n()

const formOpen = ref(false)
const query = ref('')
const range = ref<DateRange | null>(null)
const status = ref<CustomerStatusFilter>('all')

const state = computed(() => companyData.data.value)
const result = useArchiveSearch(state, 'all', query, range, status)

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
const customerCount = computed(() => activeCustomers(state.value?.customers ?? []).length)
const noFilters = computed(
  () => query.value.trim() === '' && range.value === null && status.value === 'all',
)
const resultEmptyMessage = computed(() =>
  emptyMessage.value !== null && noFilters.value ? emptyMessage.value : t('records.noMatch'),
)

const filterKey = computed(() => JSON.stringify([query.value, range.value, status.value]))
const grouped = computed(() =>
  isUnfilteredCustomerList({
    query: query.value,
    range: range.value,
    filter: 'all',
    status: status.value,
  }),
)

function openCustomer(id: string): void {
  void router.push({ name: 'customer', params: { id } })
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-foreground text-2xl font-bold tracking-tight">
          {{ $t('records.customers.title') }}
        </h1>
        <p v-if="state" class="text-muted-foreground text-sm">
          {{ $t('records.customers.count', { count: customerCount }) }}
        </p>
      </div>
      <Button v-if="canWrite" @click="formOpen = true">
        <Plus aria-hidden="true" />{{ $t('records.customerForm.newButton') }}
      </Button>
    </div>
    <CustomerFormSheet v-model:open="formOpen" @saved="openCustomer" />

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <EmptyState v-if="emptyMessage !== null" :text="emptyMessage" />
      <Card v-else-if="result" class="gap-0 overflow-hidden p-0">
        <RecordsSearchBar
          class="border-b px-4 py-3"
          v-model:query="query"
          v-model:range="range"
          v-model:status="status"
          show-status
        />
        <SearchResults
          :result="result"
          :stats-orders="statsOrders"
          :empty-message="resultEmptyMessage"
          :customer-actionable="canWrite"
          :grouped="grouped"
          :filter-key="filterKey"
          @archive-customer="actions.archiveCustomer"
          @remove-customer="actions.deleteCustomer"
        />
      </Card>
    </QueryState>
  </div>
</template>
