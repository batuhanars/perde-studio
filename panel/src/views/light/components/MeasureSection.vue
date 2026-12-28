<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'

/** Ürün sayfasının satırı: kapalıyken özeti görünür, dokununca açılır (ya da `link` ise başka sayfaya götürür). */
defineProps<{
  title: string
  summary: string
  open?: boolean
  link?: boolean
  attention?: boolean
}>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <section class="border-b">
    <button
      type="button"
      class="focus-visible:ring-ring flex min-h-14 w-full items-center gap-3 py-2 text-left outline-none focus-visible:ring-3"
      :aria-expanded="link ? undefined : open"
      @click="$emit('toggle')"
    >
      <span class="shrink-0 font-bold">{{ title }}</span>
      <span
        class="ml-auto min-w-0 text-right text-sm font-medium break-words"
        :class="attention ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'"
      >
        {{ open ? '' : summary }}
      </span>
      <ChevronRight
        class="text-muted-foreground size-5 shrink-0 transition-transform"
        :class="open && 'rotate-90'"
        aria-hidden="true"
      />
    </button>
    <div v-if="open" class="space-y-3 pb-4"><slot /></div>
  </section>
</template>
