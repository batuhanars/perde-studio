<script setup lang="ts">
import type { SupportStatus } from '@/types/support'

defineProps<{ status: SupportStatus }>()

const CLASSES: Record<SupportStatus, string> = {
  waiting: 'border-alert-warning-border bg-alert-warning-bg text-alert-warning',
  answered: 'border-primary/40 bg-primary/10 text-foreground',
  closed: 'text-muted-foreground',
}
</script>

<template>
  <Badge variant="outline" :class="CLASSES[status]">{{ $t(`support.status.${status}`) }}</Badge>
</template>
