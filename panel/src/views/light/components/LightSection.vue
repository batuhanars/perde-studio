<script setup lang="ts">
/** Başlık + altındaki satırlar; `aside` başlığın sağındaki toplam. */
defineProps<{ title: string; aside?: string }>()
</script>

<template>
  <section class="space-y-2">
    <div class="flex items-baseline justify-between gap-3">
      <h2
        class="text-muted-foreground min-w-0 text-sm font-bold tracking-wide break-words uppercase"
      >
        {{ title }}
      </h2>
      <span v-if="aside" class="text-foreground font-bold whitespace-nowrap tabular-nums">
        {{ aside }}
      </span>
    </div>
    <slot />
  </section>
</template>
