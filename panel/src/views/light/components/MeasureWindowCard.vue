<script setup lang="ts">
import { Plus, Trash2, X } from 'lucide-vue-next'
import { formatMeasurement, parseNum, segmentLabel, totalWidth } from '@shared/domain/measurement'
import { productLayerLabels } from '@shared/domain/product'
import type { QuickField } from '@shared/domain/quickMeasure'
import type { CurtainSide, SegmentKind, Window } from '@shared/domain/types'
import MeasureNote from '@/views/records/measure/MeasureNote.vue'
import MeasureField from './MeasureField.vue'

/** Pencere kartı: Duvar/Cam satırları, toplam, yükseklikler, perdeler (yalnız liste) ve not. */
const props = defineProps<{
  win: Window
  number: number
  /** Bu pencerede açık alan. */
  field: QuickField | null
  text: string
  fresh: boolean
  readOnly: boolean
}>()
defineEmits<{
  width: [segmentId: string]
  height: [side: CurtainSide]
  addSegment: [kind: SegmentKind]
  removeSegment: [segmentId: string]
  remove: []
  note: [text: string]
  noteFocus: []
}>()

const MAX_SEGMENTS = 9
const root = ref<HTMLElement | null>(null)

const isWidth = (segmentId: string) =>
  props.field?.kind === 'width' && props.field.segmentId === segmentId
const isHeight = (side: CurtainSide) => props.field?.kind === 'height' && props.field.side === side
const shown = (value: number | null) => (value === null ? '' : formatMeasurement(value))

/** Yazılmakta olan sayı toplama hemen yansır. */
const total = computed(() =>
  totalWidth(
    props.win.widthSegments.map((segment) =>
      isWidth(segment.id) && !props.fresh
        ? { width: parseNum(props.text.replace(/,$/, '')) }
        : segment,
    ),
  ),
)
const products = computed(() => productLayerLabels(props.win.productLayers))

defineExpose({
  focusNote: () => root.value?.querySelector('textarea')?.focus(),
  reveal: () => root.value?.scrollIntoView({ block: 'start' }),
})
</script>

<template>
  <section
    ref="root"
    class="scroll-mt-2 rounded-2xl border px-3 pt-1 pb-3"
    :aria-label="$t('records.measureEdit.canvas.window', { n: number })"
  >
    <div class="flex items-center">
      <h2 class="flex-1 text-lg font-bold">
        {{ $t('records.measureEdit.canvas.window', { n: number }) }}
      </h2>
      <Button
        v-if="!readOnly"
        variant="ghost"
        size="icon"
        class="text-muted-foreground -mr-2 size-11"
        :aria-label="$t('light.measure.deleteWindow', { n: number })"
        @click="$emit('remove')"
      >
        <Trash2 class="size-5" aria-hidden="true" />
      </Button>
    </div>

    <div class="space-y-1.5">
      <div v-for="(segment, index) in win.widthSegments" :key="segment.id">
        <div class="flex items-center gap-1">
          <MeasureField
            :label="segmentLabel(segment)"
            :value="isWidth(segment.id) ? text : shown(segment.width)"
            :active="isWidth(segment.id)"
            :fresh="fresh"
            :wall="segment.kind === 'wall'"
            :disabled="readOnly"
            @open="$emit('width', segment.id)"
          />
          <Button
            v-if="!readOnly && win.widthSegments.length > 1"
            variant="ghost"
            size="icon"
            class="text-muted-foreground -mr-2 size-11"
            :aria-label="$t('records.measureEdit.structure.deleteSegment', { n: index + 1 })"
            @click="$emit('removeSegment', segment.id)"
          >
            <X class="size-5" aria-hidden="true" />
          </Button>
        </div>
        <p v-if="segment.note" class="text-muted-foreground px-1 pt-1 text-sm break-words">
          {{ segment.note }}
        </p>
      </div>
    </div>

    <div class="my-2 flex flex-wrap items-center gap-2">
      <template v-if="!readOnly && win.widthSegments.length < MAX_SEGMENTS">
        <Button variant="secondary" class="h-11 px-3" @click="$emit('addSegment', 'wall')">
          <Plus aria-hidden="true" />{{ $t('records.measureEdit.structure.addWallShort') }}
        </Button>
        <Button variant="secondary" class="h-11 px-3" @click="$emit('addSegment', 'glass')">
          <Plus aria-hidden="true" />{{ $t('records.measureEdit.structure.addGlassShort') }}
        </Button>
      </template>
      <p class="text-muted-foreground ml-auto text-sm">
        {{ $t('light.measure.total') }}
        <b class="text-foreground text-xl tabular-nums" data-testid="total">
          {{ formatMeasurement(total) }}
        </b>
      </p>
    </div>

    <div class="flex gap-2">
      <MeasureField
        v-for="side in ['left', 'right'] as const"
        :key="side"
        small
        :label="$t(side === 'left' ? 'light.measure.left' : 'light.measure.right')"
        :value="isHeight(side) ? text : shown(side === 'left' ? win.leftHeight : win.rightHeight)"
        :active="isHeight(side)"
        :fresh="fresh"
        :disabled="readOnly"
        @open="$emit('height', side)"
      />
    </div>

    <p v-if="products.length > 0" class="mt-3 text-sm break-words">
      <span class="text-muted-foreground">{{ $t('light.measure.products') }}:</span>
      {{ products.join(', ') }}
    </p>

    <div class="mt-3" @focusin="$emit('noteFocus')">
      <MeasureNote
        :model-value="win.note"
        :label="$t('records.measureEdit.windowNote')"
        :disabled="readOnly"
        @commit="(note) => $emit('note', note)"
      />
    </div>
  </section>
</template>
