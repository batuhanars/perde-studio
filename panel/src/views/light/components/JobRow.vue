<script setup lang="ts">
import { formatOrderDate, formatOrderNumber, type Order } from '@shared/domain/order'
import { balanceView, orderMoney } from '@shared/domain/orderSummary'
import { formatMoney } from '@shared/domain/pricing'
import { jobBalance } from '@shared/domain/report'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'

/** İş satırı: müşteri, iş no, tarih, durum; tamamlanmışta kalan tutar ya da "Ödendi". */
const props = defineProps<{ order: Order; customerName: string }>()
const { t } = useI18n()

/** Onaylı işte kalan / "Ödendi"; fiyatsız ve fazla ödemede ortak gösterim (BO §3). */
const balance = computed(() => {
  const value = jobBalance(props.order)
  if (value === null) return null
  if (value.kind === 'paid') return { text: t('light.jobs.paid'), note: null }
  if (value.kind === 'remaining')
    return { text: t('light.jobs.remaining', { amount: formatMoney(value.amount) }), note: null }
  const view = balanceView(orderMoney(props.order))
  return { text: `${view.label} ${view.value}`.trim(), note: view.note }
})
</script>

<template>
  <RouterLink :to="{ name: 'order', params: { id: order.id } }" class="light-row">
    <span class="min-w-0 flex-1">
      <span class="text-foreground block font-semibold break-words">{{ customerName }}</span>
      <span class="text-muted-foreground block text-sm">
        {{ t('light.jobs.number', { number: formatOrderNumber(order.number) }) }} ·
        {{ formatOrderDate(order.orderDate) }}
      </span>
    </span>
    <span class="flex shrink-0 flex-col items-end gap-1">
      <OrderStatusBadge :order="order" />
      <span v-if="balance" class="text-muted-foreground text-right text-sm tabular-nums">
        {{ balance.text }}
        <span v-if="balance.note" class="block">{{ balance.note }}</span>
      </span>
    </span>
  </RouterLink>
</template>
