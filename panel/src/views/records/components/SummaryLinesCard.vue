<script setup lang="ts">
import type { Order } from '@shared/domain/order'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import type { SummaryLayerGroup } from '@shared/domain/orderSummary'
import { formatMoney } from '@shared/domain/pricing'
import SummaryGroupRows from './SummaryGroupRows.vue'

/** Başlık şeridi + ürün satırları tablosu: oda kartı ve "Siparişe dahil değil" kartı aynı düzeni kullanır. */
defineProps<{
  title: string
  groups: SummaryLayerGroup[]
  /** Verilirse başlıkta tutar olarak yazılır (oda ara toplamı); "Siparişe dahil değil" kartında yok. */
  subtotal?: number
  notIncluded?: boolean
  /** Tablo altında tek satır not (rustik toplamı). */
  footnote?: string | null
  /** Ürün durumu değiştirme (Web D3c). */
  order?: Order
  edit?: ReturnType<typeof useOrderEdit>
}>()
</script>

<template>
  <Card class="gap-0 overflow-hidden p-0">
    <div class="bg-muted/50 flex items-center justify-between gap-3 border-b px-4 py-2.5">
      <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">{{ title }}</h3>
      <span v-if="subtotal !== undefined" class="text-foreground font-bold tabular-nums">
        {{ formatMoney(subtotal) }}
      </span>
    </div>
    <Table class="min-w-[36rem]">
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('records.order.summary.columns.type') }}</TableHead>
          <TableHead>{{ $t('records.order.summary.columns.product') }}</TableHead>
          <TableHead class="text-right">{{
            $t('records.order.summary.columns.quantity')
          }}</TableHead>
          <TableHead class="text-right">{{
            $t('records.order.summary.columns.unitPrice')
          }}</TableHead>
          <TableHead class="text-right">{{ $t('records.order.summary.columns.total') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <SummaryGroupRows
          v-for="group in groups"
          :key="group.layerId"
          :group="group"
          :not-included="notIncluded"
          :order="order"
          :edit="edit"
        />
      </TableBody>
    </Table>
    <p v-if="footnote" class="text-muted-foreground border-t px-4 py-2.5 text-sm font-semibold">
      {{ footnote }}
    </p>
  </Card>
</template>
