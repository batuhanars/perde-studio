<script setup lang="ts">
import { useId } from 'vue'
import { layerPreviewSvg } from '@shared/drawing/layerPreviewSvg'
import {
  productSamplePreview,
  SAMPLE_AREA,
  type ProductSample,
} from '@shared/drawing/productSample'

/** Ürün Ekle kartı (Teslim BR, tablet `ProductCard`): ürünün küçük çizimi ve adı. */
const props = defineProps<{ label: string; sample: ProductSample; disabled?: boolean }>()
const emit = defineEmits<{ pick: [] }>()
const idPrefix = `sample${useId()}`
const svg = computed(() =>
  layerPreviewSvg(productSamplePreview(props.sample), SAMPLE_AREA, idPrefix),
)
</script>

<template>
  <button
    type="button"
    :disabled="disabled"
    class="border-line-soft enabled:hover:border-primary enabled:hover:bg-accent focus-visible:ring-ring flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] bg-white px-2 py-3 outline-none focus-visible:ring-2 disabled:opacity-40"
    @click="emit('pick')"
  >
    <!-- eslint-disable-next-line vue/no-v-html -->
    <span class="block h-16 [&>svg]:h-full [&>svg]:w-auto" v-html="svg" />
    <span class="text-foreground text-sm font-bold">{{ label }}</span>
  </button>
</template>
