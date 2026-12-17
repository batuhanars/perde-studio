<script setup lang="ts">
import { fabricUnitLabel } from '@shared/domain/catalog'
import type { OrderItem } from '@shared/domain/order'
import { GIFT_LABEL, isGift, itemTotal } from '@shared/domain/orderSummary'
import { formatMoney, formatMoneyAmount, formatQuantityNumber } from '@shared/domain/pricing'
import { supplyStatusLabel } from '@shared/domain/supplyStatus'

/** Aksesuar kalemleri (tablet `AccessoryGroup`, yazma kontrolleri olmadan). */
defineProps<{ items: readonly OrderItem[]; subtotal: number; label: string }>()
</script>

<template>
  <Card class="gap-0 overflow-hidden p-0">
    <div class="bg-muted/50 flex items-center justify-between gap-3 border-b px-4 py-2.5">
      <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">{{ label }}</h3>
      <span class="text-foreground font-bold tabular-nums">{{ formatMoney(subtotal) }}</span>
    </div>
    <Table class="min-w-[36rem]">
      <TableBody>
        <TableRow v-for="item in items" :key="item.id">
          <TableCell class="min-w-48 whitespace-normal">
            <span class="text-foreground block font-semibold">{{ item.name }}</span>
            <Badge variant="outline" class="mt-1">{{ supplyStatusLabel(item.supplyStatus) }}</Badge>
          </TableCell>
          <TableCell class="text-right font-semibold whitespace-nowrap tabular-nums">
            {{ `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}` }}
          </TableCell>
          <TableCell class="text-muted-foreground text-right whitespace-nowrap tabular-nums">
            ×
            {{
              item.unitPrice === null
                ? '—'
                : isGift(item)
                  ? GIFT_LABEL
                  : formatMoneyAmount(item.unitPrice)
            }}
          </TableCell>
          <TableCell class="text-right font-bold whitespace-nowrap tabular-nums">
            {{
              itemTotal(item) === null
                ? '—'
                : isGift(item)
                  ? GIFT_LABEL
                  : formatMoney(itemTotal(item)!)
            }}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
