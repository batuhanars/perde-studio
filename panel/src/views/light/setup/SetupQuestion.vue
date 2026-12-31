<script setup lang="ts">
defineProps<{ title: string; text: string }>()
</script>

<template>
  <div class="space-y-1.5">
    <h1 class="text-xl font-bold">{{ title }}</h1>
    <p class="text-muted-foreground text-sm">{{ text }}</p>
  </div>
</template>
