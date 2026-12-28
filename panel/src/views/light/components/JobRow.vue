<script setup lang="ts">
import { formatOrderDate, formatOrderNumber, isOrderLocked, type Order } from '@shared/domain/order'
import { orderMoney } from '@shared/domain/orderSummary'
import { formatMoney } from '@shared/domain/pricing'
import { hasMissingPrice } from '@shared/domain/report'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'

/** İş satırı: müşteri, iş no, tarih, durum; tamamlanmışta kalan tutar ya da "Ödendi". */
const props = defineProps<{ order: Order; customerName: string }>()
const { t } = useI18n()

const balance = computed(() => {
  if (!isOrderLocked(props.order) || props.order.cancelledAt !== null) return null
  const money = orderMoney(props.order)
  if (money.remaining > 0)
    return t('light.jobs.remaining', { amount: formatMoney(money.remaining) })
  // Fiyatı eksik işte "Ödendi" denmez: toplam henüz belli değil.
  return hasMissingPrice(money) ? null : t('light.jobs.paid')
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
      <span v-if="balance" class="text-muted-foreground text-sm tabular-nums">{{ balance }}</span>
    </span>
  </RouterLink>
</template>
