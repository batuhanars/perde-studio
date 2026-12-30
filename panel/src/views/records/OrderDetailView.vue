<script setup lang="ts">
import { Ruler } from 'lucide-vue-next'
import {
  cancelledLabel,
  formatOrderDate,
  formatOrderNumber,
  isOrderLockedOrCancelled,
  lockedLabel,
} from '@shared/domain/order'
import { formatDeliveryDate, summarySubtitle } from '@shared/domain/orderSummary'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import OrderEditHold from './components/OrderEditHold.vue'
import OrderHeaderEdit from './components/OrderHeaderEdit.vue'
import OrderCancel from './components/OrderCancel.vue'
import OrderHold from './components/OrderHold.vue'
import OrderUnlock from './components/OrderUnlock.vue'
import OrderSummary from './components/OrderSummary.vue'
import OrderStatusBadge from './components/OrderStatusBadge.vue'

const route = useRoute()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const orderId = computed(() => String(route.params.id))
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)

watchEffect(() => {
  if (!order.value) {
    crumbOverride.value = null
    crumbTrail.value = []
    return
  }
  crumbOverride.value = formatOrderNumber(order.value.number)
  crumbTrail.value = [
    { label: t('nav.customers'), to: { name: 'customers' } },
    ...(customer.value
      ? [
          {
            label: customer.value.name,
            to: { name: 'customer', params: { id: customer.value.id } },
          },
        ]
      : []),
  ]
})
onBeforeUnmount(() => {
  crumbOverride.value = null
  crumbTrail.value = []
})
</script>

<template>
  <div class="space-y-6">
    <BackLink
      :to="customer ? { name: 'customer', params: { id: customer.id } } : { name: 'customers' }"
    >
      {{
        customer
          ? $t('records.order.backToCustomer', { name: customer.name })
          : $t('records.order.backToCustomers')
      }}
    </BackLink>

    <QueryState
      skeleton="detail"
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <p v-if="!order || !state" class="text-muted-foreground text-sm">
        {{ $t('records.order.notFound') }}
      </p>

      <template v-else>
        <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div class="min-w-0">
            <h1 class="text-foreground text-2xl font-bold tracking-tight break-words">
              {{ customer?.name ?? '—' }} {{ formatOrderNumber(order.number) }}
            </h1>
            <p class="text-muted-foreground text-sm">
              {{ summarySubtitle(customer?.name ?? null, order) }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div>
              <p class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                {{ $t('records.order.orderDate') }}
              </p>
              <p class="text-foreground font-semibold">{{ formatOrderDate(order.orderDate) }}</p>
            </div>
            <div>
              <p class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                {{ $t('records.order.deliveryDate') }}
              </p>
              <p class="text-foreground font-semibold">
                {{ formatDeliveryDate(order.deliveryDate) }}
              </p>
            </div>
            <OrderStatusBadge :order="order" />
            <Badge v-if="order.archivedAt" variant="secondary">
              {{ $t('records.order.archived') }}
            </Badge>
            <!-- İşe girince hep özet gelir; ölçü tek düğmeyle. Tamamlanmış işte tuval yalnız görüntülenir. -->
            <Button size="lg" as-child>
              <RouterLink
                :to="{ name: 'order-measure', params: { id: order.id } }"
                data-testid="open-measure"
              >
                <Ruler aria-hidden="true" />
                {{
                  order.rooms.length === 0 && !isOrderLockedOrCancelled(order)
                    ? $t('light.measure.start')
                    : $t('records.order.openMeasure')
                }}
              </RouterLink>
            </Button>
          </div>
        </div>

        <OrderEditHold :order-id="order.id" />

        <div
          v-if="cancelledLabel(order)"
          class="border-border bg-muted text-muted-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm font-semibold"
        >
          <p>{{ cancelledLabel(order) }}</p>
          <OrderCancel :order="order" />
        </div>
        <div
          v-else-if="lockedLabel(order)"
          class="border-alert-success-border bg-alert-success-bg text-alert-success flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm font-semibold"
        >
          <p>{{ lockedLabel(order) }}</p>
          <div class="flex flex-wrap gap-2">
            <OrderUnlock :order="order" />
            <OrderCancel :order="order" />
          </div>
        </div>

        <OrderHold :key="`hold-${order.id}`" :order="order" :state="state" part="strip" />

        <!-- Açık işte iki işlem yan yana; tamamlanmış ve iptal işte iptal düğmesi üstteki şeritte. -->
        <OrderHeaderEdit :key="order.id" :order="order">
          <OrderHold :order="order" :state="state" part="button" />
          <OrderCancel v-if="!cancelledLabel(order) && !lockedLabel(order)" :order="order" />
        </OrderHeaderEdit>

        <dl
          v-if="order.modelNo || order.note"
          class="bg-muted/50 grid gap-x-8 gap-y-2 rounded-lg border p-4 text-sm sm:grid-cols-2"
        >
          <div v-if="order.modelNo">
            <dt class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              {{ $t('records.order.modelNo') }}
            </dt>
            <dd class="text-foreground break-words">{{ order.modelNo }}</dd>
          </div>
          <div v-if="order.note">
            <dt class="text-muted-foreground text-xs font-bold tracking-wide uppercase">
              {{ $t('records.order.note') }}
            </dt>
            <dd class="text-foreground break-words whitespace-pre-line">{{ order.note }}</dd>
          </div>
        </dl>

        <OrderSummary :order="order" :state="state" />
      </template>
    </QueryState>
  </div>
</template>
