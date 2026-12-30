<script setup lang="ts">
import { sizeChipTone } from '@shared/domain/productPanel'
import type { SizeChipValue } from '@shared/domain/product'
import type { Measurement, ProductLayer } from '@shared/domain/types'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * Ürün ölçü çipleri (Web D7c, tablet `SizeChips`): genişlik × yükseklik tek satırda; rustikte tek "Uzunluk" kutusu.
 * Tül, güneşlik ve rustikte boş ölçü nötr, diğerlerinde kehribar `?` (`sizeChipTone`). Pencereden (fonda öteki fondan)
 * gelen değer kutuda soluk durur (tablet gibi) ama yazılmamış sayılır: kaynağı değişince o da değişir.
 */
const props = defineProps<{
  layer: ProductLayer
  label: string
  sizes: { width: SizeChipValue; height: SizeChipValue | null }
  disabled: boolean
}>()
const emit = defineEmits<{ size: [axis: 'width' | 'height', value: Measurement] }>()

const tone = computed(() => (sizeChipTone(props.layer) === 'amber' ? 'amber' : 'neutral'))
const derivedHint = computed(() => {
  if (!props.sizes.width.fromWindow && !props.sizes.height?.fromWindow) return null
  return props.layer.type === 'fon' ? 'fromPeer' : 'fromWindow'
})
</script>

<template>
  <div class="flex items-center gap-1">
    <span
      v-if="sizes.height === null"
      class="text-text-secondary mr-1 text-sm font-semibold whitespace-nowrap"
    >
      {{ $t('records.measureEdit.products.length') }}
    </span>
    <div class="min-w-0 flex-1">
      <MeasureNumberInput
        :model-value="sizes.width.value"
        :derived="sizes.width.fromWindow"
        :label="`${label} ${sizes.height === null ? $t('records.measureEdit.products.length') : $t('records.measureEdit.width')}`"
        :disabled="disabled"
        :tone="tone"
        suffix="cm"
        @commit="(value) => emit('size', 'width', value)"
      />
    </div>
    <template v-if="sizes.height !== null">
      <span class="text-text-label text-base font-bold" aria-hidden="true">×</span>
      <div class="min-w-0 flex-1">
        <MeasureNumberInput
          :model-value="sizes.height.value"
          :derived="sizes.height.fromWindow"
          :label="`${label} ${$t('records.measureEdit.products.height')}`"
          :disabled="disabled"
          :tone="tone"
          suffix="cm"
          @commit="(value) => emit('size', 'height', value)"
        />
      </div>
    </template>
  </div>
  <p v-if="derivedHint" class="text-text-label text-xs">
    {{ $t(`records.measureEdit.products.${derivedHint}`) }}
  </p>
</template>
