<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next'
</script>

<template>
  <div
    role="alert"
    class="border-destructive/40 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
  >
    <TriangleAlert class="size-4 shrink-0" />
    {{ $t('home.inactive') }}
  </div>
</template>
