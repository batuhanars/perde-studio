<script setup lang="ts">
import { ChevronLeft } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'
import LightHeaderTools from './LightHeaderTools.vue'

/** Sade ekran başlığı; `back` verilirse geri düğmesi (geçmiş yoksa bu adrese), yoksa sağda zil ve dişli. Ek düğme slotta. */
defineProps<{ title: string; subtitle?: string; back?: RouteLocationRaw }>()
const goBack = useGoBack()
</script>

<template>
  <header
    class="bg-background sticky top-0 z-10 flex min-h-16 items-center gap-2 px-4 py-2"
    :class="back && 'border-b'"
  >
    <Button
      v-if="back"
      variant="ghost"
      size="icon"
      class="-ml-2 size-11"
      :aria-label="$t('light.back')"
      @click="goBack(back)"
    >
      <ChevronLeft class="size-6" aria-hidden="true" />
    </Button>
    <div class="min-w-0 flex-1">
      <h1
        class="text-foreground font-bold tracking-tight break-words"
        :class="back ? 'text-xl' : 'text-2xl'"
      >
        {{ title }}
      </h1>
      <p v-if="subtitle" class="text-muted-foreground text-sm break-words">{{ subtitle }}</p>
    </div>
    <slot />
    <LightHeaderTools v-if="!back" />
  </header>
</template>
