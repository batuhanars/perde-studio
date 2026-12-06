<script setup lang="ts">
import type { PaymentStatus } from '@/types/api'

defineProps<{ status: PaymentStatus }>()

const CLASSES: Record<PaymentStatus, string> = {
  pending: 'border-alert-warning-border bg-alert-warning-bg text-alert-warning',
  approved: 'border-alert-success-border bg-alert-success-bg text-alert-success',
  rejected: 'border-alert-error-border bg-alert-error-bg text-alert-error',
  cancelled: 'border-border bg-muted text-muted-foreground',
}
</script>

<template>
  <Badge variant="outline" :class="CLASSES[status]">{{ $t(`payments.status.${status}`) }}</Badge>
</template>
