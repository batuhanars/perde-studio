<script setup lang="ts">
import { orderBadge, type Order, type OrderBadgeTone } from '@shared/domain/order'

const props = defineProps<{
  order: Pick<Order, 'status' | 'lockedAt' | 'rooms'> & Partial<Pick<Order, 'cancelledAt'>>
}>()

// Tablet rozetiyle aynı dört durum; metin ve öncelik `orderBadge`de, burada yalnız renk.
const TONE_CLASSES: Record<OrderBadgeTone, string> = {
  completed: 'border-alert-success-border bg-alert-success-bg text-alert-success',
  missing: 'border-alert-warning-border bg-alert-warning-bg text-alert-warning',
  measuring: 'border-alert-info-border bg-background text-alert-info',
  draft: 'border-border bg-muted text-muted-foreground',
  // İptal (Teslim Revize BE): pasif gri ailesi, Taslak'tan beyaz zemin + üstü çizili metinle ayrılır.
  cancelled: 'border-border bg-background text-muted-foreground line-through',
}

const badge = computed(() => orderBadge(props.order))
</script>

<template>
  <Badge variant="outline" :class="TONE_CLASSES[badge.tone]">{{ badge.label }}</Badge>
</template>
