<script setup lang="ts">
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import type { ArchiveSearchResult } from '@shared/domain/archiveSearch'
import type { Customer } from '@shared/domain/customer'
import { customerStatusSummaries, groupCustomers } from '@shared/domain/customerStatus'
import type { Order } from '@shared/domain/order'
import { collapsedCustomerGroups, toggleCustomerGroup } from '@/lib/customerGroups'
import CustomerCardGrid from './CustomerCardGrid.vue'
import OrderResultsTable from './OrderResultsTable.vue'

/** Arama sonucu: Müşteriler ve Arşiv kartının içinde çizilir, bölümler boydan boya şerit başlıklıdır. */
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
  /** Müşteri kartları durum gruplarında: Müşteriler ve Arşiv ekranında, süzgeçsizken. */
  grouped?: boolean
  /** Arama ve süzgeçlerin birleşik değeri: değişince listeler başa döner (veri yenilenmesi döndürmez). */
  filterKey: string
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
    ? groupCustomers(props.result.customers, stats.value, props.showArchivedAt).map((group) => ({
        ...group,
        open: !collapsedCustomerGroups.value.includes(group.key),
      }))
    : [{ key: null, label: null, customers: props.result.customers, open: true }],
)
const { page, pageCount, visible } = usePagedList(
  () => props.result.orders,
  () => props.filterKey,
)
const STRIP_CLASS = 'bg-muted/60 text-foreground px-4 text-sm font-bold'
</script>

<template>
  <EmptyState v-if="result.isEmpty" bare class="py-12" :text="emptyMessage" />
  <div v-else class="divide-y">
    <section v-if="result.showCustomers" class="divide-y">
      <h2 :class="grouped ? 'sr-only' : [STRIP_CLASS, 'py-2.5']">
        {{ $t('records.customersTitle', { count: result.customers.length }) }}
      </h2>
      <div v-for="group in sections" :key="group.key ?? 'all'" class="divide-y">
        <button
          v-if="group.key !== null"
          type="button"
          :class="[
            STRIP_CLASS,
            'hover:bg-muted focus-visible:ring-ring/50 flex min-h-11 w-full items-center justify-between gap-2 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset',
          ]"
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
          v-if="group.open && group.customers.length > 0"
          :key="filterKey"
          class="p-4"
          :limit-key="group.key"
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
    <section
      v-if="result.showOrders && result.orders.length > 0"
      class="scroll-mt-4 divide-y [overflow-anchor:none]"
      data-paged-list
    >
      <h2 :class="[STRIP_CLASS, 'py-2.5']">
        {{ $t('records.ordersTitle', { count: result.orders.length }) }}
      </h2>
      <OrderResultsTable
        :results="visible"
        :show-archived-at="showArchivedAt"
        :actionable="actionable"
        @restore="$emit('restoreOrder', $event)"
        @remove="$emit('removeOrder', $event)"
      />
      <ListPager v-model:page="page" :page-count="pageCount" class="px-4 py-3" />
    </section>
  </div>
</template>
