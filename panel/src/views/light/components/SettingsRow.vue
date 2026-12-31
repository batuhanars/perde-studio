<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

/** Ayar satırı: `to` ile bağlantı, `action` ile düğme; ikisi de yoksa yalnız bilgi (salt okunur). */
const props = defineProps<{
  label: string
  sub?: string
  value?: string | null
  icon?: Component
  to?: RouteLocationRaw
  action?: boolean
  danger?: boolean
}>()
defineEmits<{ press: [event: MouseEvent] }>()

const tag = computed<Component | string>(() =>
  props.to ? RouterLink : props.action ? 'button' : 'div',
)
</script>

<template>
  <component
    :is="tag"
    v-bind="to ? { to } : action ? { type: 'button' } : {}"
    class="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
    :class="[
      (to || action) &&
        'hover:bg-accent focus-visible:ring-ring outline-none focus-visible:ring-3 focus-visible:ring-inset',
      danger && 'text-destructive',
    ]"
    @click="(event: MouseEvent) => $emit('press', event)"
  >
    <component :is="icon" v-if="icon" class="size-5 shrink-0" aria-hidden="true" />
    <span class="min-w-0 flex-1">
      <span class="block font-semibold break-words">{{ label }}</span>
      <span v-if="sub" class="text-muted-foreground block text-sm">{{ sub }}</span>
    </span>
    <span v-if="value" class="text-muted-foreground shrink-0 text-sm font-medium tabular-nums">
      {{ value }}
    </span>
    <ChevronRight
      v-if="to || (action && !danger)"
      class="text-muted-foreground size-5 shrink-0"
      aria-hidden="true"
    />
  </component>
</template>
