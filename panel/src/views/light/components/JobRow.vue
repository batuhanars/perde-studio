<script setup lang="ts">
import { formatOrderDate, formatOrderNumber, type Order } from '@shared/domain/order'
import { formatMoney } from '@shared/domain/pricing'
import { jobBalance } from '@shared/domain/report'
import OrderStatusBadge from '@/views/records/components/OrderStatusBadge.vue'

/** İş satırı: müşteri, iş no, tarih, durum; tamamlanmışta kalan tutar ya da "Ödendi". */
const props = defineProps<{ order: Order; customerName: string }>()
const { t } = useI18n()

const balance = computed(() => {
  const value = jobBalance(props.order)
  if (value === null) return null
  return value.kind === 'paid'
    ? t('light.jobs.paid')
    : t('light.jobs.remaining', { amount: formatMoney(value.amount) })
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
