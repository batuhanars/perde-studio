<script setup lang="ts">
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-vue-next'
import type { Component } from 'vue'

type AlertVariant = 'success' | 'info' | 'warning' | 'error'

const props = defineProps<{
  variant: AlertVariant
  title?: string
}>()

const STYLES: Record<AlertVariant, { box: string; icon: Component }> = {
  success: {
    box: 'border-alert-success-border bg-alert-success-bg text-alert-success',
    icon: CircleCheck,
  },
  info: { box: 'border-alert-info-border bg-alert-info-bg text-alert-info', icon: Info },
  warning: {
    box: 'border-alert-warning-border bg-alert-warning-bg text-alert-warning',
    icon: TriangleAlert,
  },
  error: { box: 'border-alert-error-border bg-alert-error-bg text-alert-error', icon: CircleAlert },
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
    :class="['flex items-start gap-3 rounded-md border border-l-4 px-3 py-2.5 text-sm', style.box]"
  >
    <component :is="style.icon" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <div class="min-w-0 flex-1 space-y-1">
      <p v-if="title" class="font-semibold">{{ title }}</p>
      <div><slot /></div>
    </div>
  </div>
</template>
