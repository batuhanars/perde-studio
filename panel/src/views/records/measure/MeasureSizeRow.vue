<script setup lang="ts">
import { formatMeasurement } from '@shared/domain/measurement'
import { sizeChipTone } from '@shared/domain/productPanel'
import type { SizeChipValue } from '@shared/domain/product'
import type { Measurement, ProductLayer } from '@shared/domain/types'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * Ürün ölçü çipleri (Web D7c, tablet `SizeChips`): genişlik × yükseklik tek satırda; rustikte tek "Uzunluk" kutusu.
 * Tül, güneşlik ve rustikte boş ölçü nötr, diğerlerinde kehribar `?` (`sizeChipTone`). Pencereden gelen değer yazılmamış
 * sayılır ve altında soluk gösterilir.
 */
const props = defineProps<{
  layer: ProductLayer
  label: string
  sizes: { width: SizeChipValue; height: SizeChipValue | null }
  disabled: boolean
}>()
const emit = defineEmits<{ size: [axis: 'width' | 'height', value: Measurement] }>()

const tone = computed(() => (sizeChipTone(props.layer) === 'amber' ? 'amber' : 'neutral'))
const chipValue = (chip: SizeChipValue): Measurement => (chip.fromWindow ? null : chip.value)
const fromWindowText = computed(() =>
  [props.sizes.width, props.sizes.height]
    .filter((chip): chip is SizeChipValue => chip !== null && chip.fromWindow)
    .map((chip) => formatMeasurement(chip.value))
    .join(' × '),
)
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
        :model-value="chipValue(sizes.width)"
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
          :model-value="chipValue(sizes.height)"
          :label="`${label} ${$t('records.measureEdit.products.height')}`"
          :disabled="disabled"
          :tone="tone"
          suffix="cm"
          @commit="(value) => emit('size', 'height', value)"
        />
      </div>
    </template>
  </div>
  <p v-if="fromWindowText" class="text-text-label text-xs">
    {{ $t('records.measureEdit.products.fromWindow') }}: {{ fromWindowText }}
  </p>
</template>
