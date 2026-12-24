<script setup lang="ts">
import { useId } from 'vue'
import type { ProductLayer, Window } from '@shared/domain/types'
import { layerPreview } from '@shared/drawing/layerPreview'
import { layerPreviewSvg } from '@shared/drawing/layerPreviewSvg'

/** Tek perdenin canlı önizlemesi (Teslim BR, tablet `LayerPreviewCanvas`): seçenek değişince çizim de değişir. */
const props = defineProps<{
  win: Window
  layer: ProductLayer
  ribbonSpacingCm: number | null
  /** Çizim alanı (dp); kutuya oranı korunarak sığar. */
  width: number
  height: number
}>()
const idPrefix = `preview${useId()}`
const svg = computed(() => {
  const area = { width: props.width, height: props.height }
  const preview = layerPreview(props.win, props.layer, area, props.ribbonSpacingCm)
  return preview === null ? '' : layerPreviewSvg(preview, area, idPrefix)
})
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="[&>svg]:size-full" data-testid="layer-preview" v-html="svg" />
</template>
