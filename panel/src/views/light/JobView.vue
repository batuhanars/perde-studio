<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import { formatOrderDate, formatOrderNumber, type Order } from '@shared/domain/order'
import JobContent from './components/JobContent.vue'
import LightHeader from './components/LightHeader.vue'

/** Sade iş sayfası: bilgi verir, küçük işleri halleder (ödeme, teslim tarihi, ürün durumu). */
const route = useRoute()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const { canWrite } = useOwnerWrite()
const actions = useRecordActions()
const goBack = useGoBack()
const afterOverlay = useAfterOverlay()

const orderId = computed(() => String(route.params.id))
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)
const subtitle = computed(() =>
  order.value
    ? `${t('light.jobs.number', { number: formatOrderNumber(order.value.number) })} · ${formatOrderDate(order.value.orderDate)}`
    : undefined,
)

// İşlemler burada durur: silinen işin içeriği (JobContent) işlem bitmeden kalkar.
async function archive(target: Order): Promise<void> {
  if (await actions.archiveOrder(target)) afterOverlay(() => goBack({ name: 'jobs' }))
}
async function remove(target: Order): Promise<void> {
  const list = { name: target.archivedAt ? 'archive' : 'jobs' }
  if (await actions.deleteOrder(target)) afterOverlay(() => goBack(list))
}
</script>

<template>
  <div>
    <LightHeader
      :title="order ? (customer?.name ?? '—') : t('records.order.crumb')"
      :subtitle="subtitle"
      :back="{ name: 'jobs' }"
      :title-to="customer ? { name: 'customer', params: { id: customer.id } } : undefined"
    >
      <Button
        v-if="order && canWrite"
        variant="destructive-outline"
        size="icon"
        class="size-11"
        :disabled="actions.busy.value"
        :aria-label="t('light.job.remove')"
        @click="remove(order)"
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </LightHeader>
    <div class="p-4">
      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <p v-if="!order || !state" class="text-muted-foreground text-sm">
          {{ t('records.order.notFound') }}
        </p>
        <JobContent
          v-else
          :key="order.id"
          :order="order"
          :customer="customer"
          :state="state"
          :record-busy="actions.busy.value"
          @archive="archive(order)"
          @restore="actions.unarchiveOrder(order)"
        />
      </QueryState>
    </div>
  </div>
</template>
