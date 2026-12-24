<script setup lang="ts">
import type { Component } from 'vue'
import { Inbox } from 'lucide-vue-next'

/** Boş liste: ikon + tek cümle. `bare` = zaten bir kartın içinde, çerçevesiz. */
withDefaults(defineProps<{ text: string; icon?: Component; bare?: boolean }>(), {
  icon: () => Inbox,
})
</script>

<template>
  <div
    class="flex flex-col items-center gap-3 px-6 text-center"
    :class="bare ? 'py-8' : 'bg-card rounded-xl border py-12 shadow-sm'"
  >
    <span
      class="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-full"
      aria-hidden="true"
    >
      <component :is="icon" class="size-5" />
    </span>
    <p class="text-muted-foreground max-w-sm text-sm">{{ text }}</p>
  </div>
</template>
