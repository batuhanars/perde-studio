<script setup lang="ts">
import type { ArchiveSearchResult } from '@shared/domain/archiveSearch'
import type { Customer } from '@shared/domain/customer'
import { customerStatusSummaries } from '@shared/domain/customerStatus'
import type { Order } from '@shared/domain/order'
import CustomerCardGrid from './CustomerCardGrid.vue'
import OrderResultsTable from './OrderResultsTable.vue'

const props = defineProps<{
  result: ArchiveSearchResult
  /** Kart sayaçlarının sayıldığı siparişler: Müşteriler'de aktifler, Arşiv'de hepsi. */
  statsOrders: readonly Order[]
  emptyMessage: string
  showArchivedAt?: boolean
  /** Satır/kart menüleri (Web D9, yalnız Arşiv ekranı). */
  actionable?: boolean
  /** Yalnız müşteri kartı menüsü (Web D9c, Müşteriler ekranı); sipariş satırlarına menü eklemez. */
  customerActionable?: boolean
}>()
defineEmits<{
  archiveCustomer: [customer: Customer]
  restoreCustomer: [customer: Customer]
  removeCustomer: [customer: Customer]
  restoreOrder: [order: Order]
  removeOrder: [order: Order]
}>()

const stats = computed(() => customerStatusSummaries(props.statsOrders))
</script>

<template>
  <p v-if="result.isEmpty" class="text-muted-foreground text-sm">{{ emptyMessage }}</p>
  <div v-else class="space-y-6">
    <section v-if="result.showCustomers" class="space-y-3">
      <h2 class="text-foreground text-sm font-bold">
        {{ $t('records.customersTitle', { count: result.customers.length }) }}
      </h2>
      <CustomerCardGrid
        :customers="result.customers"
        :stats="stats"
        :show-archived-at="showArchivedAt"
        :actionable="actionable || customerActionable"
        @archive="$emit('archiveCustomer', $event)"
        @restore="$emit('restoreCustomer', $event)"
        @remove="$emit('removeCustomer', $event)"
      />
    </section>
    <section v-if="result.showOrders && result.orders.length > 0" class="space-y-3">
      <h2 class="text-foreground text-sm font-bold">
        {{ $t('records.ordersTitle', { count: result.orders.length }) }}
      </h2>
      <OrderResultsTable
        :results="result.orders"
        :show-archived-at="showArchivedAt"
        :actionable="actionable"
        @restore="$emit('restoreOrder', $event)"
        @remove="$emit('removeOrder', $event)"
      />
    </section>
  </div>
</template>
