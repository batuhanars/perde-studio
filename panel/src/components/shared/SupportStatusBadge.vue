<script setup lang="ts">
import type { SupportStatus } from '@/types/support'
import type { BadgeTone } from './StatusBadge.vue'

defineProps<{ status: SupportStatus }>()

const TONES: Record<SupportStatus, BadgeTone> = {
  waiting: 'warning',
  answered: 'info',
  closed: 'neutral',
}
</script>

<template>
  <StatusBadge :tone="TONES[status]">{{ $t(`support.status.${status}`) }}</StatusBadge>
</template>
