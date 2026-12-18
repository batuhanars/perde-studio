<script setup lang="ts">
import SupplyStatusMenu from './SupplyStatusMenu.vue'
import type { Order } from '@shared/domain/order'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import { UNCOUNTED_TEXT } from '@shared/domain/layerCalc'
import type { SummaryLayerGroup, SummaryRow } from '@shared/domain/orderSummary'
import { formatMoney, formatMoneyAmount, formatQuantity } from '@shared/domain/pricing'
import { catalogNoun } from '@shared/domain/productTypes'
import { supplyStatusLabel } from '@shared/domain/supplyStatus'
import { toTurkishUpperCase } from '@shared/lib/text'

/** Bir perdenin grubu: katman satırı, altında "+ ek kalem" satırları, ek kalemi varsa alt toplam (tablet `LayerGroupView`). */
defineProps<{
  group: SummaryLayerGroup
  /** "Siparişe dahil değil" kartında durum sütunu boş kalır, satırda "Dahil değil" etiketi görünür. */
  notIncluded?: boolean
  /** Durum değiştirme (Web D3c): verilmezse çip yalnız etiket gösterir. */
  order?: Order
  edit?: ReturnType<typeof useOrderEdit>
}>()

function isUncounted(row: SummaryRow, addon: boolean): boolean {
  return addon && row.total === null
}
</script>

<template>
  <template
    v-for="(row, index) in [group.base, ...group.addons]"
    :key="`${row.layerId}-${row.addonId}`"
  >
    <TableRow :class="isUncounted(row, index > 0) ? 'opacity-50' : ''">
      <TableCell class="align-top whitespace-nowrap">
        <template v-if="index === 0">
          <Badge variant="secondary">{{ toTurkishUpperCase(row.label) }}</Badge>
          <Badge v-if="notIncluded" variant="outline" class="mt-1 block w-fit">
            {{ $t('records.order.summary.notIncludedTag') }}
          </Badge>
        </template>
      </TableCell>
      <TableCell class="min-w-48 align-top whitespace-normal">
        <span
          class="block font-semibold"
          :class="row.fabricName === null ? 'text-muted-foreground' : 'text-foreground'"
        >
          {{
            index > 0
              ? `+ ${row.fabricName ?? ''}`
              : (row.fabricName ?? catalogNoun(row.layerType).noneSelected)
          }}
        </span>
        <span v-if="row.fabricSub" class="text-muted-foreground block text-sm">
          {{ row.fabricSub }}
        </span>
        <span v-if="row.options" class="text-muted-foreground block text-sm">{{
          row.options
        }}</span>
        <span v-if="row.pleatName" class="text-muted-foreground block text-sm">
          {{ row.pleatName }}
        </span>
        <SupplyStatusMenu
          v-if="!notIncluded && order && edit"
          :order="order"
          :edit="edit"
          :target="
            row.addonId === null
              ? { kind: 'layer', layerId: row.layerId }
              : { kind: 'addon', layerId: row.layerId, addonId: row.addonId }
          "
          :status="row.supplyStatus"
        />
        <Badge v-else-if="!notIncluded" variant="outline" class="mt-1">
          {{ supplyStatusLabel(row.supplyStatus) }}
        </Badge>
      </TableCell>
      <TableCell class="text-right font-semibold whitespace-nowrap tabular-nums">
        {{ formatQuantity(row.quantity, row.unit) }}
      </TableCell>
      <TableCell class="text-muted-foreground text-right whitespace-nowrap tabular-nums">
        × {{ row.unitPrice === null ? '—' : formatMoneyAmount(row.unitPrice) }}
      </TableCell>
      <TableCell class="text-right font-bold whitespace-nowrap tabular-nums">
        <span v-if="isUncounted(row, index > 0)" class="text-xs font-semibold">
          {{ UNCOUNTED_TEXT }}
        </span>
        <template v-else>{{ row.total === null ? '—' : formatMoney(row.total) }}</template>
      </TableCell>
    </TableRow>
  </template>
  <TableRow v-if="group.subtotal !== null" class="bg-muted/50">
    <TableCell colspan="4" class="text-muted-foreground text-sm font-semibold">
      {{ `${group.label} toplamı` }}
    </TableCell>
    <TableCell class="text-right font-bold whitespace-nowrap tabular-nums">
      {{ formatMoney(group.subtotal) }}
    </TableCell>
  </TableRow>
</template>
