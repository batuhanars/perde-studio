<script setup lang="ts">
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { compareOrdersNewestFirst } from '@shared/domain/archiveSearch'
import type { Customer } from '@shared/domain/customer'
import { activeOrders } from '@shared/domain/order'
import { notifyError, notifySuccess } from '@/lib/notify'
import CustomerFormSheet from '@/views/records/components/CustomerFormSheet.vue'
import ContactActions from './components/ContactActions.vue'
import JobRow from './components/JobRow.vue'
import LightHeader from './components/LightHeader.vue'

/** Telefonun müşteri sayfası: bilgiler, iletişim, işleri; düzenle, sil, arşivle. */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { canWrite } = useOwnerWrite()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const { messageFor } = useErrorMessage()
const companyData = useCompanyData()
const createOrder = useCreateOrder()
const actions = useRecordActions()
const goBack = useGoBack()
const afterOverlay = useAfterOverlay()

const customerId = computed(() => String(route.params.id))
const customer = computed(
  () => companyData.data.value?.customers.find((c) => c.id === customerId.value) ?? null,
)
// Arşivdeki müşteride bütün işleri görünür; aktif müşterinin arşivlenmiş işi Arşiv'dedir (tam panelle aynı).
const orders = computed(() => {
  const own = (companyData.data.value?.orders ?? []).filter(
    (o) => o.customerId === customerId.value,
  )
  return (customer.value?.archivedAt ? own : activeOrders(own))
    .slice()
    .sort(compareOrdersNewestFirst)
})
const { page, pageCount, visible } = usePagedList(orders, customerId)

const formOpen = ref(false)

async function archive(target: Customer): Promise<void> {
  if (await actions.archiveCustomer(target)) afterOverlay(() => goBack({ name: 'customers' }))
}
async function remove(target: Customer): Promise<void> {
  // Silmeden önce okunur: iş sayfasından gelindiyse o iş de silinmiştir, oraya dönülmez.
  const back = router.options.history.state.back
  const fromJob = typeof back === 'string' && back.startsWith('/orders/')
  if (!(await actions.deleteCustomer(target))) return
  afterOverlay(() => {
    if (fromJob) void router.replace({ name: 'jobs' })
    else goBack({ name: 'customers' })
  })
}

async function newJob(target: Customer): Promise<void> {
  if (createOrder.isPending.value) return
  const ok = await confirm({
    title: t('light.newJob.confirmTitle', { name: target.name }),
    description: target.phone ?? undefined,
    confirmLabel: t('light.newJob.confirm'),
    cancelLabel: t('records.customerForm.cancel'),
  })
  if (!ok) return
  try {
    const id = await createOrder.mutateAsync(target.id)
    notifySuccess(t('feedback.orderAdded'))
    // Yeni işin ilk adımı ölçüdür; geri dönünce önce iş sayfası gelir.
    await router.push({ name: 'order', params: { id } })
    await router.push({ name: 'order-measure', params: { id } })
  } catch (error) {
    notifyError(writeErrorText(error))
  }
}
</script>

<template>
  <div>
    <LightHeader :title="customer?.name ?? t('records.detail.crumb')" :back="{ name: 'customers' }">
      <template v-if="customer && canWrite">
        <Button
          v-if="!customer.archivedAt"
          variant="outline"
          size="icon"
          class="size-11"
          :aria-label="t('light.customers.edit')"
          @click="formOpen = true"
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          variant="destructive-outline"
          size="icon"
          class="size-11"
          :disabled="actions.busy.value"
          :aria-label="t('light.customers.remove')"
          @click="remove(customer)"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </template>
    </LightHeader>
    <div class="space-y-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <p v-if="!customer" class="text-muted-foreground text-sm">
          {{ t('records.detail.notFound') }}
        </p>
        <div v-else class="space-y-4">
          <Badge v-if="customer.archivedAt" variant="secondary">
            {{ t('records.detail.archived') }}
          </Badge>
          <dl class="bg-card space-y-3 rounded-lg border p-4">
            <div>
              <dt class="text-muted-foreground text-sm">{{ t('records.detail.phone') }}</dt>
              <dd class="font-medium break-words">{{ customer.phone ?? '—' }}</dd>
            </div>
            <div>
              <dt class="text-muted-foreground text-sm">{{ t('records.detail.address') }}</dt>
              <dd class="font-medium break-words">
                {{ customer.address ?? t('records.detail.addressMissing') }}
              </dd>
            </div>
          </dl>
          <ContactActions :customer="customer" />

          <section class="space-y-3 pt-2">
            <h2 class="font-bold">{{ t('records.ordersTitle', { count: orders.length }) }}</h2>
            <Button
              v-if="canWrite && !customer.archivedAt"
              variant="outline"
              class="h-12 w-full"
              :disabled="createOrder.isPending.value"
              @click="newJob(customer)"
            >
              <Plus aria-hidden="true" />{{ t('records.customerForm.newOrder') }}
            </Button>
            <EmptyState v-if="orders.length === 0" :text="t('records.detail.noOrders')" />
            <div v-else data-paged-list>
              <JobRow v-for="order in visible" :key="order.id" :order="order" />
              <ListPager v-model:page="page" :page-count="pageCount" />
            </div>
          </section>

          <div v-if="canWrite" class="pt-6">
            <Button
              v-if="customer.archivedAt"
              variant="outline"
              class="h-12 w-full"
              :disabled="actions.busy.value"
              @click="actions.unarchiveCustomer(customer)"
            >
              {{ t('records.actions.restore') }}
            </Button>
            <Button
              v-else
              variant="outline"
              class="h-12 w-full"
              :disabled="actions.busy.value"
              @click="archive(customer)"
            >
              {{ t('light.customers.archive') }}
            </Button>
          </div>
        </div>
      </QueryState>
    </div>
    <CustomerFormSheet v-model:open="formOpen" :customer="customer" />
  </div>
</template>
