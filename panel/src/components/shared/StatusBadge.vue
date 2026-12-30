<script setup lang="ts">
export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'hold'

/** Durum rozeti: yumuşak zemin + nokta. Renk yalnız tondan gelir, metin durumu her zaman söyler. */
defineProps<{ tone: BadgeTone; struck?: boolean }>()

const TONES: Record<BadgeTone, string> = {
  success: 'bg-alert-success-bg text-alert-success',
  warning: 'bg-alert-warning-bg text-alert-warning',
  error: 'bg-alert-error-bg text-alert-error',
  info: 'bg-alert-info-bg text-alert-info',
  neutral: 'bg-muted text-muted-foreground',
  hold: 'bg-plise-bg text-plise-fg',
}
</script>

<template>
  <Badge class="gap-1.5 border-transparent" :class="TONES[tone]">
    <span class="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
    <span :class="struck && 'line-through'"><slot /></span>
  </Badge>
</template>
