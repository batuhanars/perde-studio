<script setup lang="ts">
import { MapPin, Pencil, Phone, Plus } from 'lucide-vue-next'
import {
  addressWebMapUrl,
  canCallCustomer,
  canLocateCustomer,
  initialsFromName,
  phoneCallUrl,
} from '@shared/domain/customer'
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

const route = useRoute()
const router = useRouter()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const customerId = computed(() => String(route.params.id))
const customer = computed(
  () => companyData.data.value?.customers.find((c) => c.id === customerId.value) ?? null,
)
// Müşterinin aktif siparişleri; arşivli siparişler Arşiv ekranındadır (tablet `CustomerDetailScreen` ile aynı süzme).
const orders = computed(() =>
  activeOrders(
    (companyData.data.value?.orders ?? []).filter((o) => o.customerId === customerId.value),
  ),
)
const formOpen = ref(false)
const createOrder = useCreateOrder()
const { writeErrorText } = useWriteError()
const createError = computed(() =>
  createOrder.error.value ? writeErrorText(createOrder.error.value) : null,
)

async function newOrder(): Promise<void> {
  if (!customer.value || createOrder.isPending.value) return
  try {
    const id = await createOrder.mutateAsync(customer.value.id)
    await router.push({ name: 'order', params: { id } })
  } catch {
    // hata düğmenin altında gösterilir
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
    <RouterLink :to="{ name: 'customers' }" class="text-muted-foreground text-sm hover:underline">
      {{ $t('records.detail.back') }}
    </RouterLink>

    <QueryState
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
          v-if="!customer.archivedAt"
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
                <dd class="text-foreground break-words">{{ customer.address ?? '—' }}</dd>
              </div>
            </dl>
            <div class="flex flex-wrap gap-2">
              <Button v-if="!customer.archivedAt" variant="outline" @click="formOpen = true">
                <Pencil aria-hidden="true" />{{ $t('records.customerForm.editButton') }}
              </Button>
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
          </div>
        </Card>

        <section class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-foreground text-sm font-bold">
              {{ $t('records.ordersTitle', { count: orders.length }) }}
            </h2>
            <Button
              v-if="!customer.archivedAt"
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
            <p v-if="lastOrderDate" class="text-muted-foreground text-sm font-semibold">
              {{ $t('records.detail.lastOrder', { date: formatOrderDate(lastOrderDate) }) }}
            </p>
          </div>

          <AlertMessage v-if="createError" variant="error">{{ createError }}</AlertMessage>
          <p v-if="orders.length === 0" class="text-muted-foreground text-sm">
            {{ $t('records.detail.noOrders') }}
          </p>
          <Card v-else class="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{{ $t('records.columns.order') }}</TableHead>
                  <TableHead>{{ $t('records.columns.date') }}</TableHead>
                  <TableHead>{{ $t('records.columns.rooms') }}</TableHead>
                  <TableHead>{{ $t('records.columns.summary') }}</TableHead>
                  <TableHead>{{ $t('records.columns.status') }}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow
                  v-for="order in orders"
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
                  <TableCell class="whitespace-nowrap">{{
                    formatOrderDate(order.orderDate)
                  }}</TableCell>
                  <TableCell>{{ order.rooms.length }}</TableCell>
                  <TableCell class="text-muted-foreground max-w-xs truncate">
                    {{ orderSummary(order) }}
                  </TableCell>
                  <TableCell><OrderStatusBadge :order="order" /></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Card>
        </section>
      </template>
    </QueryState>
  </div>
</template>
