<script setup lang="ts">
import { UserPlus } from 'lucide-vue-next'
import {
  activeCustomers,
  compareCustomersNewestFirst,
  matchesCustomerSearch,
} from '@shared/domain/customer'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import LightPage from './components/LightPage.vue'

/** Telefonun müşteri listesi (Ayarlar > Müşteriler): işi olmayan müşteriye de buradan ulaşılır. */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { canWrite } = useOwnerWrite()
const { messageFor } = useErrorMessage()
const companyData = useCompanyData()
const afterOverlay = useAfterOverlay()

const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
watch(query, (q) => void router.replace({ query: { ...route.query, q: q || undefined } }))
const customers = computed(() =>
  activeCustomers(companyData.data.value?.customers ?? []).sort(compareCustomersNewestFirst),
)
const rows = computed(() => customers.value.filter((c) => matchesCustomerSearch(c, query.value)))
const { page, pageCount, visible } = usePagedList(rows, query)
const emptyText = computed(() => {
  if (customers.value.length > 0) return t('light.customers.noMatch')
  return t(canWrite.value ? 'light.newJob.none' : 'light.customers.none')
})

const formOpen = ref(false)
function openSaved(id: string): void {
  afterOverlay(() => void router.push({ name: 'customer', params: { id } }))
}
</script>

<template>
  <LightPage :title="t('nav.customers')" :back="{ name: 'settings' }">
    <Input
      v-model="query"
      type="search"
      class="h-11"
      autocomplete="off"
      :placeholder="t('light.newJob.search')"
      :aria-label="t('light.newJob.search')"
    />
    <Button v-if="canWrite" variant="outline" class="h-12 w-full" @click="formOpen = true">
      <UserPlus aria-hidden="true" />{{ t('records.customerForm.newButton') }}
    </Button>
    <QueryState
      skeleton="rows"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <EmptyState v-if="rows.length === 0" :text="emptyText" />
      <div v-else data-paged-list>
        <RouterLink
          v-for="customer in visible"
          :key="customer.id"
          :to="{ name: 'customer', params: { id: customer.id } }"
          class="light-row"
        >
          <span class="min-w-0 flex-1">
            <span class="text-foreground block font-semibold break-words">{{ customer.name }}</span>
            <span class="text-muted-foreground block text-sm">{{ customer.phone ?? '—' }}</span>
          </span>
        </RouterLink>
        <ListPager v-model:page="page" :page-count="pageCount" />
      </div>
    </QueryState>
    <CustomerFormSheet v-model:open="formOpen" @saved="openSaved" />
  </LightPage>
</template>
