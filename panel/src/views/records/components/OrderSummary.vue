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
import { canEditMoney, withAllOrdered } from '@shared/domain/orderMoney'
import OrderAccessoriesCard from './OrderAccessoriesCard.vue'
import OrderComplete from './OrderComplete.vue'
import OrderDocumentButtons from './OrderDocumentButtons.vue'
import OrderInstallation from './OrderInstallation.vue'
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
// Tek düzenleme/tutuş örneği: kartlar ve çipler aynı `edit`i kullanır (Web D3).
const edit = useOrderEdit(() => props.order)
const { confirm } = useConfirm()
const { t } = useI18n()
const isWritable = useOrderWritable()

async function markAllOrdered(): Promise<void> {
  const ok = await confirm({
    title: t('records.order.money.supply.markAll'),
    description: t('records.order.money.supply.markAllBody', {
      count: supplyCounts.value.not_ordered,
    }),
    confirmLabel: t('records.order.money.supply.apply'),
    cancelLabel: t('records.order.money.common.cancel'),
  })
  if (ok) await edit.quick(withAllOrdered(props.order), t('feedback.supplyOrdered'))
}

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
      <span class="flex flex-wrap items-center justify-between gap-3">
        {{ notInShopSummary(supplyCounts) }}
        <Button
          v-if="
            isWritable(order) && supplyCounts.not_ordered > 0 && canEditMoney(order, 'supplyStatus')
          "
          size="sm"
          variant="outline"
          :disabled="edit.lockedByOther.value || edit.busy.value"
          @click="markAllOrdered"
        >
          {{ $t('records.order.money.supply.markAll') }}
        </Button>
      </span>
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
          :order="order"
          :edit="edit"
        />
        <SummaryLinesCard
          v-if="notIncluded.length > 0"
          :title="$t('records.order.summary.notIncluded')"
          :groups="notIncluded"
          not-included
        />
        <OrderAccessoriesCard
          :order="order"
          :edit="edit"
          :subtotal="accessoriesSubtotal"
          :label="accessoriesLabel(order)"
        />
      </div>
      <div class="min-w-0 space-y-4">
        <!-- Sağ sütun tabletteki gibi kart kart; montaj bölümü çizilmezse kartı da görünmez. -->
        <Card
          class="p-4 empty:hidden [&_h2]:text-sm [&_h2]:tracking-wide [&_h2]:uppercase"
          data-testid="installation-card"
        >
          <OrderInstallation :order="order" :state="state" :edit="edit" />
        </Card>
        <OrderMoneyCard :order="order" :edit="edit">
          <OrderComplete :order="order" :state="state" :edit="edit" />
        </OrderMoneyCard>
        <OrderDocumentButtons :order="order" :shop-name="state.settings.shopName" :state="state" />
      </div>
    </div>
  </div>
</template>
