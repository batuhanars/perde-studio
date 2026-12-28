<script setup lang="ts">
/** Başlık + altındaki satırlar; `aside` başlığın sağındaki toplam. */
defineProps<{ title: string; aside?: string }>()
</script>

<template>
  <section class="space-y-1">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="text-foreground min-w-0 text-[1.0625rem] font-bold break-words">
        {{ title }}
      </h2>
      <span
        v-if="aside"
        class="text-foreground text-[1.0625rem] font-bold whitespace-nowrap tabular-nums"
      >
        {{ aside }}
      </span>
    </div>
    <slot />
  </section>
</template>
