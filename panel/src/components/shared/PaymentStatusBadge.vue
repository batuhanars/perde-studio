<script setup lang="ts">
import type { PaymentStatus } from '@/types/api'
import type { BadgeTone } from './StatusBadge.vue'

defineProps<{ status: PaymentStatus }>()

const TONES: Record<PaymentStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
  cancelled: 'neutral',
}
</script>

<template>
  <StatusBadge :tone="TONES[status]">{{ $t(`payments.status.${status}`) }}</StatusBadge>
</template>
