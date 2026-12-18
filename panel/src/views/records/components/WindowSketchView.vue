<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import { windowSketch } from '@shared/domain/document'
import type { Window } from '@shared/domain/types'
import { windowSketchSvg } from '@shared/documents/windowSketch'

const props = defineProps<{ window: Window; shop: ShopSettings }>()

// Tabletin PDF çizimiyle aynı SVG. Metinleri `escapeHtml`den geçtiği için `v-html` yalnız burada güvenlidir.
const svg = computed(() => windowSketchSvg(windowSketch(props.window, props.shop.ribbonSpacingCm)))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <!-- Çizim PDF renkleriyle gelir; koyu temada okunsun diye kâğıt zemini her temada beyazdır. -->
  <div
    class="border-border w-full max-w-2xl rounded-lg border bg-white p-4 [&>svg]:mx-auto [&>svg]:block [&>svg]:h-auto [&>svg]:max-h-[60vh] [&>svg]:w-full"
    v-html="svg"
  />
</template>
