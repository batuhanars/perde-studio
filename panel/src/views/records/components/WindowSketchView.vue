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
  <div class="w-full max-w-xl [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" v-html="svg" />
</template>
