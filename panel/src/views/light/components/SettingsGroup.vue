<script setup lang="ts">
/** Ayar satırları grubu: başlık ve çizgiyle ayrık satırlar. */
defineProps<{ title: string }>()
</script>

<template>
  <section class="space-y-1.5">
    <h2 class="text-muted-foreground text-sm font-semibold">{{ title }}</h2>
    <div class="bg-card divide-y overflow-hidden rounded-xl border">
      <slot />
    </div>
  </section>
</template>
