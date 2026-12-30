<script setup lang="ts">
import { orderBadge, type Order, type OrderBadgeTone } from '@shared/domain/order'
import type { BadgeTone } from '@/components/shared/StatusBadge.vue'

const props = defineProps<{
  order: Pick<Order, 'status' | 'lockedAt' | 'completedAt' | 'rooms'> &
    Partial<Pick<Order, 'cancelledAt' | 'onHoldAt'>>
}>()

// Tablet rozetiyle aynı durumlar; metin ve öncelik `orderBadge`de, burada yalnız renk.
const TONES: Record<OrderBadgeTone, BadgeTone> = {
  completed: 'success',
  approved: 'info',
  onHold: 'hold',
  missing: 'warning',
  measuring: 'info',
  draft: 'neutral',
  // İptal (Teslim Revize BE): Taslak ile aynı gri, üstü çizili metinle ayrılır.
  cancelled: 'neutral',
}

const badge = computed(() => orderBadge(props.order))
</script>

<template>
  <StatusBadge :tone="TONES[badge.tone]" :struck="badge.tone === 'cancelled'">
    {{ badge.label }}
  </StatusBadge>
</template>
