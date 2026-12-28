<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { pdfOf, type DocumentPageHandle } from '@/lib/documentPage'
import LightHeader from './LightHeader.vue'
import PinchZoom from './PinchZoom.vue'

const DOCUMENT_WIDTH_PX = 595

/** Sade belge ekranı: ekrana sığmış kâğıt, altta düğmeler (`actions`), üstünde isteğe bağlı satır (`notice`). */
defineProps<{
  title: string
  subtitle?: string
  back: RouteLocationRaw
  /** `null`: belge yok, varsayılan alan çizilir. */
  html: string | null
}>()

const page = ref<DocumentPageHandle | null>(null)
defineExpose({
  print: async (fileName: string) => page.value?.print(fileName),
  toPdf: (fileName: string) => pdfOf(page.value, fileName),
})
</script>

<template>
  <div class="flex h-full flex-col">
    <LightHeader :title="title" :subtitle="subtitle" :back="back" />
    <slot name="notice" />
    <div class="bg-muted/50 min-h-0 flex-1">
      <PinchZoom v-if="html !== null" :key="html" :content-width="DOCUMENT_WIDTH_PX">
        <DocumentPage ref="page" bare :html="html" :title="title" />
      </PinchZoom>
      <div v-else class="text-muted-foreground p-4 text-sm"><slot /></div>
    </div>
    <div
      v-if="html !== null"
      class="bg-card flex shrink-0 gap-2 border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] [&_button]:h-12 [&>*]:min-w-0 [&>*]:flex-1"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
