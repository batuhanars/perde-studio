<script setup lang="ts">
import { getInitials } from '@/lib/format'

/** Baş harfli yuvarlak; ad hemen yanında yazdığı için ekran okuyucuya kapalı. */
defineProps<{ name: string; large?: boolean }>()
</script>

<template>
  <span
    class="bg-primary/10 text-primary flex shrink-0 items-center justify-center rounded-full font-bold"
    :class="large ? 'size-12 text-base' : 'size-9 text-xs'"
    aria-hidden="true"
  >
    {{ getInitials(name) }}
  </span>
</template>
