<script setup lang="ts">
import { getInitials } from '@/lib/format'

/** Baş harfli yuvarlak; ad hemen yanında yazdığı için ekran okuyucuya kapalı. `solid`: dolu marka rengi (Perde Studio). */
defineProps<{ name: string; large?: boolean; solid?: boolean }>()
</script>

<template>
  <span
    class="flex shrink-0 items-center justify-center rounded-full font-bold"
    :class="[
      large ? 'size-12 text-base' : 'size-9 text-xs',
      solid ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
    ]"
    aria-hidden="true"
  >
    {{ getInitials(name) }}
  </span>
</template>
