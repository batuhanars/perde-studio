<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import LightHeader from './LightHeader.vue'

/** Sekme çubuksuz sade sayfa: geri düğmeli başlık, içerik ve varsa altta sabit duran düğme. */
defineProps<{ title: string; subtitle?: string; back: RouteLocationRaw }>()
</script>

<template>
  <div class="flex min-h-full flex-col">
    <LightHeader :title="title" :subtitle="subtitle" :back="back" />
    <div
      class="flex-1 space-y-4 p-4"
      :class="!$slots.footer && 'pb-[calc(1rem+env(safe-area-inset-bottom))]'"
    >
      <slot />
    </div>
    <footer
      v-if="$slots.footer"
      class="bg-background sticky bottom-0 border-t px-4 pt-2 pb-[calc(0.6rem+env(safe-area-inset-bottom))]"
    >
      <slot name="footer" />
    </footer>
  </div>
</template>
