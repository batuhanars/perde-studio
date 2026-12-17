<script setup lang="ts">
import { orderMoney, orderMoneyRows } from '@shared/domain/orderSummary'
import type { Order } from '@shared/domain/order'

/** Tutar Özeti (tablet `MoneyCard`, yazma kontrolleri olmadan): satırlar `orderMoneyRows`tan, hesap `orderMoney`de. */
const props = defineProps<{ order: Order }>()

const rows = computed(() => orderMoneyRows(props.order, orderMoney(props.order)))
</script>

<template>
  <Card class="gap-2 p-4">
    <h3 class="text-foreground text-sm font-bold tracking-wide uppercase">
      {{ $t('records.order.summary.moneyTitle') }}
    </h3>
    <ul class="space-y-2">
      <li v-for="(row, index) in rows" :key="`${row.key}-${row.paymentId ?? index}`">
        <div v-if="row.sign === '='" class="bg-border mb-2 ml-7 h-px" aria-hidden="true" />
        <div class="flex items-center gap-1.5">
          <span class="text-muted-foreground w-5 text-center font-bold" aria-hidden="true">
            {{ row.sign }}
          </span>
          <div
            class="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border px-3 py-2"
            :class="
              row.key === 'remaining' || row.key === 'grandTotal'
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'bg-muted/50'
            "
          >
            <span
              class="min-w-0 text-sm"
              :class="row.key === 'remaining' ? 'font-bold' : 'font-semibold'"
            >
              {{ row.label }}
            </span>
            <span
              class="font-bold whitespace-nowrap tabular-nums"
              :class="row.key === 'remaining' ? 'text-lg' : ''"
            >
              {{ row.value }}
            </span>
          </div>
        </div>
      </li>
    </ul>
  </Card>
</template>
