<script setup lang="ts">
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import type { ArchiveSearchResult } from '@shared/domain/archiveSearch'
import type { Customer } from '@shared/domain/customer'
import { customerStatusSummaries, groupCustomers } from '@shared/domain/customerStatus'
import type { Order } from '@shared/domain/order'
import { collapsedCustomerGroups, toggleCustomerGroup } from '@/lib/customerGroups'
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
  /** Müşteri kartları durum gruplarında: yalnız Müşteriler ekranında ve süzgeçsizken. */
  grouped?: boolean
}>()
defineEmits<{
  archiveCustomer: [customer: Customer]
  restoreCustomer: [customer: Customer]
  removeCustomer: [customer: Customer]
  restoreOrder: [order: Order]
  removeOrder: [order: Order]
}>()

const stats = computed(() => customerStatusSummaries(props.statsOrders))
// Gruplama kapalıyken tek, başlıksız bölüm: kart ızgarası tek yerde yazılır.
const sections = computed(() =>
  props.grouped
    ? groupCustomers(props.result.customers, stats.value).map((group) => ({
        ...group,
        open: !collapsedCustomerGroups.value.includes(group.key),
      }))
    : [{ key: null, label: null, customers: props.result.customers, open: true }],
)
</script>

<template>
  <p v-if="result.isEmpty" class="text-muted-foreground text-sm">{{ emptyMessage }}</p>
  <div v-else class="space-y-6">
    <section v-if="result.showCustomers" class="space-y-3">
      <h2 class="text-foreground text-sm font-bold">
        {{ $t('records.customersTitle', { count: result.customers.length }) }}
      </h2>
      <div v-for="group in sections" :key="group.key ?? 'all'" class="space-y-3">
        <button
          v-if="group.key !== null"
          type="button"
          class="text-foreground focus-visible:ring-ring/50 flex min-h-11 w-full items-center justify-between gap-2 border-b text-left text-sm font-bold outline-none focus-visible:ring-3"
          :aria-expanded="group.open"
          @click="toggleCustomerGroup(group.key)"
        >
          {{ group.label }} · {{ group.customers.length }}
          <component
            :is="group.open ? ChevronDown : ChevronRight"
            class="text-muted-foreground size-4 shrink-0"
            aria-hidden="true"
          />
        </button>
        <CustomerCardGrid
          v-if="group.open"
          :customers="group.customers"
          :stats="stats"
          :show-archived-at="showArchivedAt"
          :actionable="actionable || customerActionable"
          @archive="$emit('archiveCustomer', $event)"
          @restore="$emit('restoreCustomer', $event)"
          @remove="$emit('removeCustomer', $event)"
        />
      </div>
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
