<script setup lang="ts">
import {
  cancelledLabel,
  formatOrderDate,
  formatOrderNumber,
  lockedLabel,
} from '@shared/domain/order'
import { formatDeliveryDate, summarySubtitle } from '@shared/domain/orderSummary'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import OrderEditHold from './components/OrderEditHold.vue'
import OrderHeaderEdit from './components/OrderHeaderEdit.vue'
import OrderCancel from './components/OrderCancel.vue'
import OrderUnlock from './components/OrderUnlock.vue'
import OrderDocumentButtons from './components/OrderDocumentButtons.vue'
import OrderMeasureTab from './components/OrderMeasureTab.vue'
import OrderSummaryTab from './components/OrderSummaryTab.vue'
import OrderStatusBadge from './components/OrderStatusBadge.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const TAB_MEASURE = 'measure'
const TAB_SUMMARY = 'summary'
const TABS = [TAB_MEASURE, TAB_SUMMARY] as const

const orderId = computed(() => String(route.params.id))
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)

// Seçili sekme adreste (`?tab=`); bilinmeyen değer varsayılana düşer.
const tab = computed({
  get: () => {
    const raw = String(route.query.tab ?? '')
    return (TABS as readonly string[]).includes(raw) ? raw : TAB_MEASURE
  },
  set: (value: string) => {
    void router.replace({ query: { ...route.query, tab: value } })
  },
})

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
    <RouterLink
      :to="customer ? { name: 'customer', params: { id: customer.id } } : { name: 'customers' }"
      class="text-muted-foreground text-sm hover:underline"
    >
      {{
        customer
          ? $t('records.order.backToCustomer', { name: customer.name })
          : $t('records.order.backToCustomers')
      }}
    </RouterLink>

    <QueryState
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
        <div v-else class="flex justify-end">
          <OrderCancel :order="order" />
        </div>

        <OrderHeaderEdit :key="order.id" :order="order" />

        <OrderDocumentButtons :order="order" :shop-name="state.settings.shopName" :state="state" />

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

        <Tabs v-model="tab">
          <TabsList :aria-label="$t('records.order.tabs.label')">
            <TabsTrigger :value="TAB_MEASURE">{{ $t('records.order.tabs.measure') }}</TabsTrigger>
            <TabsTrigger :value="TAB_SUMMARY">{{ $t('records.order.tabs.summary') }}</TabsTrigger>
          </TabsList>
          <TabsContent :value="TAB_MEASURE" class="pt-2">
            <OrderMeasureTab :order="order" :shop="state.settings" />
          </TabsContent>
          <TabsContent :value="TAB_SUMMARY" class="pt-2">
            <OrderSummaryTab :order="order" :state="state" />
          </TabsContent>
        </Tabs>
      </template>
    </QueryState>
  </div>
</template>
