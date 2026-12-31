<script setup lang="ts">
import { useArchiveSearch } from '@/composables/useArchiveSearch'
import ArchivedCustomerRow from './components/ArchivedCustomerRow.vue'
import JobRow from './components/JobRow.vue'
import LightPage from './components/LightPage.vue'

/** Telefonun Arşiv sayfası (Ayarlar > Arşiv): işler salt okunur açılır, müşteri buradan geri alınır. Arama ve sekme adreste durur. */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const actions = useRecordActions()

const tab = useQueryTab(['jobs', 'customers'])
const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
watch(query, (q) => void router.replace({ query: { ...route.query, q: q || undefined } }))

const state = computed(() => companyData.data.value)
const result = useArchiveSearch(state, 'archived', query, ref(null))
const jobs = computed(() => result.value?.orders ?? [])
const customers = computed(() => result.value?.customers ?? [])
const tabs = computed(() => [
  { key: 'jobs' as const, label: t('records.ordersTitle', { count: jobs.value.length }) },
  {
    key: 'customers' as const,
    label: t('records.customersTitle', { count: customers.value.length }),
  },
])
const { page, pageCount, visible } = usePagedList(jobs, [query, tab])
const customerPages = usePagedList(customers, [query, tab])

const jobCount = (customerId: string) =>
  (state.value?.orders ?? []).filter((order) => order.customerId === customerId).length
const emptyText = computed(() => {
  if (query.value.trim() !== '') return t('light.archive.noMatch')
  return t(tab.value === 'jobs' ? 'light.archive.noJobs' : 'light.archive.noCustomers')
})
</script>

<template>
  <LightPage :title="t('nav.archive')" :back="{ name: 'settings' }">
    <Input
      v-model="query"
      type="search"
      class="h-11"
      autocomplete="off"
      :placeholder="t('light.jobs.search')"
      :aria-label="t('light.jobs.search')"
    />
    <div class="flex gap-2" role="group" :aria-label="t('nav.archive')">
      <Button
        v-for="item in tabs"
        :key="item.key"
        :variant="item.key === tab ? 'default' : 'outline'"
        class="h-11 rounded-full px-4"
        :aria-pressed="item.key === tab"
        @click="tab = item.key"
      >
        {{ item.label }}
      </Button>
    </div>
    <QueryState
      skeleton="rows"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <EmptyState v-if="(tab === 'jobs' ? jobs : customers).length === 0" :text="emptyText" />
      <div v-else-if="tab === 'jobs'" data-paged-list>
        <JobRow
          v-for="row in visible"
          :key="row.order.id"
          :order="row.order"
          :customer-name="row.customer?.name ?? '—'"
        />
        <ListPager v-model:page="page" :page-count="pageCount" />
      </div>
      <div v-else data-paged-list>
        <ArchivedCustomerRow
          v-for="customer in customerPages.visible.value"
          :key="customer.id"
          :customer="customer"
          :job-count="jobCount(customer.id)"
          :restorable="canWrite"
          :disabled="actions.busy.value"
          @restore="actions.unarchiveCustomer(customer)"
        />
        <ListPager
          v-model:page="customerPages.page.value"
          :page-count="customerPages.pageCount.value"
        />
      </div>
    </QueryState>
  </LightPage>
</template>
