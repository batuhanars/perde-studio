<script setup lang="ts">
import JobSupplierSheet from './components/JobSupplierSheet.vue'
import LightHeader from './components/LightHeader.vue'

/** İşin Sipariş Föyü (`/orders/:id/supplier-sheet/:brandKey`). */
const route = useRoute()
const { t } = useI18n()
const companyData = useCompanyData()
const { messageFor } = useErrorMessage()

const orderId = computed(() => String(route.params.id))
const state = computed(() => companyData.data.value)
const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
</script>

<template>
  <JobSupplierSheet
    v-if="order && state"
    :key="order.id"
    :order="order"
    :state="state"
    :brand-key="String(route.params.brandKey)"
  />
  <div v-else>
    <LightHeader
      :title="t('records.document.supplier.title')"
      :back="{ name: 'order', params: { id: orderId } }"
    />
    <div class="text-muted-foreground p-4 text-sm">
      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        {{ t('records.document.unavailable') }}
      </QueryState>
    </div>
  </div>
</template>
