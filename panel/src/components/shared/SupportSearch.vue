<script setup lang="ts">
import { Search } from 'lucide-vue-next'

/** Gelen kutusunun arama satırı; kartın üstünde durur. */
defineProps<{ placeholder: string }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="border-b px-4 py-3">
    <div class="relative w-full sm:w-80">
      <Search
        class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        v-model="model"
        type="search"
        class="pl-9"
        :placeholder="placeholder"
        :aria-label="placeholder"
      />
    </div>
  </div>
</template>
