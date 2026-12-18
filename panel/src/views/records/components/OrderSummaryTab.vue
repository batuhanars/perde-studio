<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import {
  accessoriesLabel,
  orderMoney,
  orderSummaryNotIncludedGroups,
  orderSummaryRows,
  orderWarningText,
} from '@shared/domain/orderSummary'
import { notInShopCount, notInShopSummary, orderSupplyCounts } from '@shared/domain/supplyStatus'
import type { PersistedState } from '@shared/persistence/buildState'
import OrderAccessoriesCard from './OrderAccessoriesCard.vue'
import OrderMoneyCard from './OrderMoneyCard.vue'
import SummaryLinesCard from './SummaryLinesCard.vue'

const props = defineProps<{ order: Order; state: PersistedState }>()

// Hesap ve etiketler tabletle aynı `shared/` fonksiyonlarından gelir; panelde para/miktar hesabı yok.
const groups = computed(() =>
  orderSummaryRows(
    props.order,
    props.state.fabrics,
    props.state.pleatTypes,
    props.state.productVariants,
  ),
)
const notIncluded = computed(() =>
  orderSummaryNotIncludedGroups(
    props.order,
    props.state.fabrics,
    props.state.pleatTypes,
    props.state.productVariants,
  ),
)
const supplyCounts = computed(() => orderSupplyCounts(props.order))
const warning = computed(() =>
  props.order.lockedAt === null ? orderWarningText(props.order) : null,
)
// Tek düzenleme/tutuş örneği (Web D3).
const edit = useOrderEdit(() => props.order)

const accessoriesSubtotal = computed(() => orderMoney(props.order).accessories)
</script>

<template>
  <div class="space-y-4">
    <p
      v-if="warning"
      class="border-alert-warning-border bg-alert-warning-bg text-alert-warning rounded-lg border px-4 py-2 text-sm font-semibold"
    >
      {{ warning }}
    </p>
    <p
      v-if="supplyCounts.total > 0"
      class="rounded-lg border px-4 py-2 text-sm font-semibold"
      :class="
        notInShopCount(supplyCounts) > 0
          ? 'border-alert-warning-border bg-alert-warning-bg text-alert-warning'
          : 'border-alert-success-border bg-alert-success-bg text-alert-success'
      "
    >
      {{ notInShopSummary(supplyCounts) }}
    </p>

    <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div class="min-w-0 space-y-4">
        <p v-if="groups.length === 0" class="text-muted-foreground text-sm">
          {{ $t('records.order.summary.noProducts') }}
        </p>
        <SummaryLinesCard
          v-for="group in groups"
          :key="group.roomId"
          :title="group.roomName"
          :groups="group.layers"
          :subtotal="group.subtotal"
          :footnote="group.rustikTally"
        />
        <SummaryLinesCard
          v-if="notIncluded.length > 0"
          :title="$t('records.order.summary.notIncluded')"
          :groups="notIncluded"
          not-included
        />
        <OrderAccessoriesCard
          v-if="order.items.length > 0"
          :items="order.items"
          :subtotal="accessoriesSubtotal"
          :label="accessoriesLabel(order)"
        />
      </div>
      <OrderMoneyCard :order="order" :edit="edit" />
    </div>
  </div>
</template>
