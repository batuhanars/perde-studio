<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import { panelSupplierSummary } from '@/lib/supplierSheet'
import SupplierSheetPreview from './components/SupplierSheetPreview.vue'

/** Sipariş Föyü sayfası (Teslim Revize BH2): `/orders/:id/supplier-sheet/:brandKey`. */
const route = useRoute()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const orderId = computed(() => String(route.params.id))
const brandKey = computed(() => String(route.params.brandKey))
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)
const brandName = computed(() =>
  order.value && state.value
    ? (panelSupplierSummary(order.value, state.value).groups.find((g) => g.key === brandKey.value)
        ?.name ?? '')
    : '',
)

watchEffect(() => {
  if (!order.value) {
    crumbOverride.value = null
    crumbTrail.value = []
    return
  }
  const title = t('records.document.supplier.title')
  crumbOverride.value = brandName.value ? `${title} · ${brandName.value}` : title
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
    {
      label: formatOrderNumber(order.value.number),
      to: { name: 'order', params: { id: orderId.value }, query: { tab: 'summary' } },
    },
  ]
})
onBeforeUnmount(() => {
  crumbOverride.value = null
  crumbTrail.value = []
})
</script>

<template>
  <QueryState
    skeleton="document"
    :pending="companyData.isPending.value"
    :failed="companyData.isError.value"
    :error-text="messageFor(companyData.error.value, 'records.errors')"
    @retry="companyData.refetch()"
  >
    <p v-if="!order || !state" class="text-muted-foreground text-sm">
      {{ $t('records.document.unavailable') }}
    </p>
    <SupplierSheetPreview v-else :order="order" :state="state" :brand-key="brandKey" />
  </QueryState>
</template>
