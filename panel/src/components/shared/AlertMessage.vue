<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-vue-next'
import type { Component } from 'vue'

type AlertVariant = 'success' | 'info' | 'warning' | 'error'

const props = defineProps<{
  variant: AlertVariant
  title?: string
}>()

const STYLES: Record<AlertVariant, { border: string; tile: string; icon: Component }> = {
  success: {
    border: 'border-alert-success-border/40',
    tile: 'bg-alert-success-bg text-alert-success',
    icon: CircleCheck,
  },
  info: {
    border: 'border-alert-info-border/30',
    tile: 'bg-alert-info-bg text-alert-info',
    icon: Info,
  },
  warning: {
    border: 'border-alert-warning-border/50',
    tile: 'bg-alert-warning-bg text-alert-warning',
    icon: TriangleAlert,
  },
  error: {
    border: 'border-alert-error-border/50',
    tile: 'bg-alert-error-bg text-alert-error',
    icon: CircleAlert,
  },
}

// Hata ve uyarı anında okunur (alert), başarı ve bilgi sakin duyurulur (status).
const role = computed(() =>
  props.variant === 'error' || props.variant === 'warning' ? 'alert' : 'status',
)
const style = computed(() => STYLES[props.variant])
</script>

<template>
  <div
    :role="role"
    :class="[
      'bg-card text-card-foreground flex items-start gap-3 rounded-xl border px-3 py-2.5 text-sm shadow-xs',
      style.border,
    ]"
  >
    <span
      :class="['flex size-8 shrink-0 items-center justify-center rounded-lg', style.tile]"
      aria-hidden="true"
    >
      <component :is="style.icon" class="size-4" />
    </span>
    <div class="min-w-0 flex-1 space-y-1 self-center">
      <p v-if="title" class="font-semibold">{{ title }}</p>
      <div><slot /></div>
    </div>
  </div>
</template>
