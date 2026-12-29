<script setup lang="ts">
import { notifyError, notifySuccess } from '@/lib/notify'
import { Archive, ArchiveRestore, MapPin, Pencil, Phone, Plus, Trash2 } from 'lucide-vue-next'
import { buildFabricLabelMap } from '@shared/domain/archiveSearch'
import {
  addressWebMapUrl,
  canCallCustomer,
  canLocateCustomer,
  initialsFromName,
  phoneCallUrl,
} from '@shared/domain/customer'
import {
  CUSTOMER_JOBS_NO_MATCH,
  CUSTOMER_JOBS_SEARCH_PLACEHOLDER,
  customerJobsCount,
  customerJobsView,
} from '@shared/domain/customerJobsFilter'
import type { CustomerStatusFilter } from '@shared/domain/customerStatus'
import {
  activeOrders,
  formatOrderDate,
  formatOrderNumber,
  mostRecentOrderDate,
  orderSummary,
} from '@shared/domain/order'
import { crumbOverride } from '@/lib/breadcrumb'
import CustomerFormSheet from './components/CustomerFormSheet.vue'
import OrderStatusBadge from './components/OrderStatusBadge.vue'
import RecordActionsMenu from './components/RecordActionsMenu.vue'
import RecordsSearchBar from './components/RecordsSearchBar.vue'

const route = useRoute()
const router = useRouter()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const customerId = computed(() => String(route.params.id))
const customer = computed(
  () => companyData.data.value?.customers.find((c) => c.id === customerId.value) ?? null,
)
// Aktif müşteride yalnız aktif siparişler (arşivliler Arşiv ekranındadır, tablet ile aynı süzme). Arşivli müşteride
// bütün siparişleri görünür: Arşivden Çıkar / Sil tek tek yapılabilsin (Web D9 §2a).
const orders = computed(() => {
  const own = (companyData.data.value?.orders ?? []).filter(
    (o) => o.customerId === customerId.value,
  )
  return customer.value?.archivedAt ? own : activeOrders(own)
})
// İş araması ve durum süzmesi (iş sayısı 5'i aşınca): bellekte, tabletle aynı `customerJobsView`.
const query = ref('')
const status = ref<CustomerStatusFilter>('all')
const fabricLabels = computed(() => buildFabricLabelMap(companyData.data.value?.fabrics ?? []))
const jobs = computed(() =>
  customerJobsView(orders.value, { query: query.value, status: status.value }, fabricLabels.value),
)
function resetJobsFilter(): void {
  query.value = ''
  status.value = 'all'
}
// Başka müşteriye geçince (aynı bileşen kullanılır) ve çubuk kalkınca süzme sıfırlanır.
watch(customerId, resetJobsFilter)
watch(
  () => jobs.value.showFilter,
  (shown) => {
    if (!shown) resetJobsFilter()
  },
)

const { canWrite } = useOwnerWrite()
const actions = useRecordActions()

async function archiveCustomer(): Promise<void> {
  if (customer.value && (await actions.archiveCustomer(customer.value))) {
    await router.push({ name: 'customers' })
  }
}
async function deleteCustomer(): Promise<void> {
  if (customer.value && (await actions.deleteCustomer(customer.value))) {
    await router.push({ name: 'customers' })
  }
}
const formOpen = ref(false)
const createOrder = useCreateOrder()
const { t } = useI18n()
const { writeErrorText } = useWriteError()

async function newOrder(): Promise<void> {
  if (!customer.value || createOrder.isPending.value) return
  try {
    const id = await createOrder.mutateAsync(customer.value.id)
    notifySuccess(t('feedback.orderAdded'))
    // Yeni işin ilk adımı ölçüdür (telefon ve tabletle aynı).
    await router.push({ name: 'order-measure', params: { id } })
  } catch (error) {
    // Numara alma ya da yazma: ikisi de aynı iletiyle söylenir.
    notifyError(writeErrorText(error))
  }
}
const lastOrderDate = computed(() => mostRecentOrderDate(orders.value))

function openOrder(id: string): void {
  void router.push({ name: 'order', params: { id } })
}

watchEffect(() => {
  crumbOverride.value = customer.value?.name ?? null
})
onBeforeUnmount(() => {
  crumbOverride.value = null
})
</script>

<template>
  <div class="space-y-6">
    <BackLink :to="{ name: 'customers' }">
      {{ $t('records.detail.back') }}
    </BackLink>

    <QueryState
      skeleton="detail"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <p v-if="!customer" class="text-muted-foreground text-sm">
        {{ $t('records.detail.notFound') }}
      </p>

      <template v-else>
        <div class="flex flex-wrap items-center gap-3">
          <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
            {{ customer.name }}
          </h1>
          <Badge v-if="customer.archivedAt" variant="secondary">
            {{ $t('records.detail.archived') }}
          </Badge>
        </div>

        <CustomerFormSheet
          v-if="canWrite && !customer.archivedAt"
          v-model:open="formOpen"
          :customer="customer"
        />

        <Card>
          <div class="flex flex-wrap items-start gap-x-6 gap-y-4 px-6">
            <span
              class="bg-primary/10 text-primary flex size-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold"
              aria-hidden="true"
            >
              {{ initialsFromName(customer.name) }}
            </span>
            <dl class="grid min-w-0 flex-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              <div>
                <dt class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  {{ $t('records.detail.phone') }}
                </dt>
                <dd class="text-foreground text-lg font-semibold">{{ customer.phone ?? '—' }}</dd>
              </div>
              <div class="min-w-0">
                <dt class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  {{ $t('records.detail.address') }}
                </dt>
                <dd
                  class="break-words"
                  :class="customer.address ? 'text-foreground' : 'text-alert-warning'"
                >
                  {{ customer.address ?? $t('records.detail.addressMissing') }}
                </dd>
              </div>
            </dl>
            <div class="flex w-full flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap gap-2">
                <Button v-if="canCallCustomer(customer.phone)" as-child variant="outline">
                  <a :href="phoneCallUrl(customer.phone!)">
                    <Phone aria-hidden="true" />{{ $t('records.detail.call') }}
                  </a>
                </Button>
                <Button v-if="canLocateCustomer(customer.address)" as-child variant="outline">
                  <a
                    :href="addressWebMapUrl(customer.address!)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin aria-hidden="true" />{{ $t('records.detail.locate') }}
                  </a>
                </Button>
              </div>
              <div class="flex flex-wrap gap-2">
                <Button
                  v-if="canWrite && !customer.archivedAt"
                  variant="outline"
                  @click="formOpen = true"
                >
                  <Pencil aria-hidden="true" />{{ $t('records.customerForm.editButton') }}
                </Button>
                <template v-if="canWrite">
                  <Button
                    v-if="customer.archivedAt"
                    variant="outline"
                    :disabled="actions.busy.value"
                    @click="actions.unarchiveCustomer(customer)"
                  >
                    <ArchiveRestore aria-hidden="true" />{{ $t('records.actions.restore') }}
                  </Button>
                  <Button
                    v-else
                    variant="outline"
                    :disabled="actions.busy.value"
                    @click="archiveCustomer"
                  >
                    <Archive aria-hidden="true" />{{ $t('records.actions.archive') }}
                  </Button>
                  <Button
                    variant="destructive-outline"
                    :disabled="actions.busy.value"
                    @click="deleteCustomer"
                  >
                    <Trash2 aria-hidden="true" />{{ $t('records.actions.remove') }}
                  </Button>
                </template>
              </div>
            </div>
          </div>
        </Card>

        <section class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-baseline gap-x-3">
              <h2 class="text-foreground text-sm font-bold">
                {{ $t('records.ordersTitle', { count: customerJobsCount(jobs, orders.length) }) }}
              </h2>
              <p v-if="lastOrderDate" class="text-muted-foreground text-sm">
                {{ $t('records.detail.lastOrder', { date: formatOrderDate(lastOrderDate) }) }}
              </p>
            </div>
            <Button
              v-if="canWrite && !customer.archivedAt"
              size="sm"
              :disabled="createOrder.isPending.value"
              @click="newOrder"
            >
              <Plus aria-hidden="true" />{{
                createOrder.isPending.value
                  ? $t('records.customerForm.creatingOrder')
                  : $t('records.customerForm.newOrder')
              }}
            </Button>
          </div>

          <RecordsSearchBar
            v-if="jobs.showFilter"
            v-model:query="query"
            v-model:status="status"
            show-status
            hide-range
            :placeholder="CUSTOMER_JOBS_SEARCH_PLACEHOLDER"
          />
          <EmptyState v-if="orders.length === 0" :text="$t('records.detail.noOrders')" />
          <EmptyState v-else-if="jobs.jobs.length === 0" :text="CUSTOMER_JOBS_NO_MATCH" />
          <Card v-else class="overflow-hidden p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('records.columns.order') }}</TableHead>
                  <TableHead>{{ $t('records.columns.date') }}</TableHead>
                  <TableHead>{{ $t('records.columns.rooms') }}</TableHead>
                  <TableHead>{{ $t('records.columns.summary') }}</TableHead>
                  <TableHead>{{ $t('records.columns.status') }}</TableHead>
                  <TableHead v-if="canWrite" class="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="order in jobs.jobs"
                  :key="order.id"
                  class="cursor-pointer"
                  @click="openOrder(order.id)"
                >
                  <TableCell class="font-semibold whitespace-nowrap">
                    <RouterLink
                      :to="{ name: 'order', params: { id: order.id } }"
                      class="hover:underline"
                      @click.stop
                    >
                      {{ formatOrderNumber(order.number) }}
                    </RouterLink>
                  </TableCell>
                  <TableCell class="text-muted-foreground whitespace-nowrap">{{
                    formatOrderDate(order.orderDate)
                  }}</TableCell>
                  <TableCell>{{ order.rooms.length }}</TableCell>
                  <TableCell class="text-muted-foreground max-w-xs truncate">
                    {{ orderSummary(order) }}
                  </TableCell>
                  <TableCell><OrderStatusBadge :order="order" /></TableCell>
                  <TableCell v-if="canWrite" class="w-10 py-1">
                    <RecordActionsMenu
                      :archived="order.archivedAt !== null"
                      :disabled="actions.busy.value"
                      :label="
                        $t('records.actions.menu', { label: formatOrderNumber(order.number) })
                      "
                      @archive="actions.archiveOrder(order)"
                      @restore="actions.unarchiveOrder(order)"
                      @remove="actions.deleteOrder(order)"
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </section>
      </template>
    </QueryState>
  </div>
</template>
