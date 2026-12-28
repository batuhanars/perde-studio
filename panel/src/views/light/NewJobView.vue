<script setup lang="ts">
import { UserPlus } from 'lucide-vue-next'
import {
  activeCustomers,
  compareCustomersNewestFirst,
  matchesCustomerSearch,
  matchesPhoneQuery,
  type Customer,
} from '@shared/domain/customer'
import { activeOrders, isOrderOpen } from '@shared/domain/order'
import type { OrderTarget } from '@/composables/useCreateOrder'
import { notifyError, notifySuccess } from '@/lib/notify'
import LightHeader from './components/LightHeader.vue'
import NewCustomerSheet from './components/NewCustomerSheet.vue'

/** Yeni İş: müşteri seç ya da ekle, iş açılır ve iş sayfasına geçilir. Kayıt yolu tam panelle aynı (`useCreateOrder`). */
const router = useRouter()
const { t } = useI18n()
const { canWrite } = useOwnerWrite()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const { messageFor } = useErrorMessage()
const companyData = useCompanyData()
const createOrder = useCreateOrder()

const query = ref('')
const customers = computed(() =>
  activeCustomers(companyData.data.value?.customers ?? []).sort(compareCustomersNewestFirst),
)
const rows = computed(() => customers.value.filter((c) => matchesCustomerSearch(c, query.value)))
const { page, pageCount, visible } = usePagedList(rows, query)
const openCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const order of activeOrders(companyData.data.value?.orders ?? [])) {
    if (isOrderOpen(order)) counts.set(order.customerId, (counts.get(order.customerId) ?? 0) + 1)
  }
  return counts
})

const formOpen = ref(false)
/** Aranan bulunamadıysa yazılan forma taşınır; telefon biçimindeyse telefona. */
const initial = computed(() => {
  const text = query.value.trim()
  return matchesPhoneQuery(text, text) ? { name: '', phone: text } : { name: text, phone: '' }
})
const formError = computed(() =>
  createOrder.error.value ? writeErrorText(createOrder.error.value) : null,
)
function openForm(): void {
  createOrder.reset()
  formOpen.value = true
}

/** Pencereyi kapatır ve geçmişteki kaydının (`useOverlayBack`) geri alınmasını bekler; yoksa geri tuşu buraya döner. */
async function closeForm(): Promise<void> {
  if (!formOpen.value) return
  const hasEntry = window.history.state?.overlay === true
  const left = new Promise<void>((resolve) => {
    if (!hasEntry) return resolve()
    const stop = router.afterEach(() => {
      stop()
      resolve()
    })
  })
  formOpen.value = false
  await left
}

async function open(target: OrderTarget): Promise<void> {
  if (createOrder.isPending.value) return
  let id: string
  try {
    id = await createOrder.mutateAsync(target)
  } catch (error) {
    notifyError(writeErrorText(error))
    return
  }
  notifySuccess(t('feedback.orderAdded'))
  await closeForm()
  // `replace`: iş sayfasından geri dönünce müşteri seçimi yeniden açılmaz.
  await router.replace({ name: 'order', params: { id } })
  // Yeni işin ilk adımı ölçüdür; geri dönünce iş sayfası gelir.
  await router.push({ name: 'order-measure', params: { id } })
}

async function pick(customer: Customer): Promise<void> {
  const ok = await confirm({
    title: t('light.newJob.confirmTitle', { name: customer.name }),
    description: customer.phone ?? undefined,
    confirmLabel: t('light.newJob.confirm'),
    cancelLabel: t('records.customerForm.cancel'),
  })
  if (ok) await open(customer.id)
}
</script>

<template>
  <div>
    <LightHeader
      :title="t('records.customerForm.newOrder')"
      :subtitle="t('light.newJob.subtitle')"
      :back="{ name: 'jobs' }"
    />
    <div class="space-y-3 p-4">
      <p v-if="!canWrite" class="text-muted-foreground">
        {{ t('records.writeErrors.permission') }}
      </p>
      <template v-else>
        <Input
          v-model="query"
          type="search"
          class="h-11"
          autocomplete="off"
          :placeholder="t('light.newJob.search')"
          :aria-label="t('light.newJob.search')"
        />
        <Button variant="outline" class="h-12 w-full" @click="openForm">
          <UserPlus aria-hidden="true" />{{ t('records.customerForm.newButton') }}
        </Button>

        <QueryState
          skeleton="rows"
          :pending="companyData.isPending.value"
          :failed="companyData.isError.value"
          :error-text="messageFor(companyData.error.value, 'records.errors')"
          @retry="companyData.refetch()"
        >
          <EmptyState
            v-if="rows.length === 0"
            :text="t(customers.length === 0 ? 'light.newJob.none' : 'light.newJob.noMatch')"
          />
          <div v-else data-paged-list>
            <button
              v-for="customer in visible"
              :key="customer.id"
              type="button"
              class="light-row"
              :disabled="createOrder.isPending.value"
              @click="pick(customer)"
            >
              <span class="min-w-0 flex-1">
                <span class="text-foreground block font-semibold break-words">
                  {{ customer.name }}
                </span>
                <span class="text-muted-foreground block text-sm">{{ customer.phone ?? '—' }}</span>
              </span>
              <span
                v-if="openCounts.has(customer.id)"
                class="text-muted-foreground shrink-0 text-sm"
              >
                {{ t('light.newJob.openJobs', { count: openCounts.get(customer.id) }) }}
              </span>
            </button>
            <ListPager v-model:page="page" :page-count="pageCount" />
          </div>
        </QueryState>
      </template>
    </div>

    <NewCustomerSheet
      :open="formOpen"
      :initial="initial"
      :busy="createOrder.isPending.value"
      :error-text="formError"
      @close="formOpen = false"
      @submit="open"
    />
  </div>
</template>
