<script setup lang="ts">
import { ArrowUp, ChevronRight, Plus, Trash2, X } from 'lucide-vue-next'
import { layerFabricLines } from '@shared/domain/catalog'
import type { LayerEditCatalog } from '@shared/domain/layerEdits'
import { formatMeasurement, parseNum, segmentLabel, totalWidth } from '@shared/domain/measurement'
import { formatMoney, layerTotal } from '@shared/domain/pricing'
import type { QuickField } from '@shared/domain/quickMeasure'
import type { CurtainSide, SegmentKind, Window } from '@shared/domain/types'
import MeasureNote from '@/views/records/measure/MeasureNote.vue'
import { quickProductRows, type QuickProductRow } from '@shared/domain/quickProductRows'
import MeasureField from './MeasureField.vue'

/** Pencere kartı: Duvar/Cam satırları, toplam, yükseklikler, açılıp kapanan perde listesi ve not. */
const props = defineProps<{
  win: Window
  number: number
  catalog: LayerEditCatalog | null
  /** Bu pencerede açık alan. */
  field: QuickField | null
  text: string
  fresh: boolean
  /** Perde listesi kapalı; ürün seçilirken yine açık durur. */
  collapsed: boolean
  readOnly: boolean
}>()
defineEmits<{
  width: [segmentId: string]
  height: [side: CurtainSide]
  addSegment: [kind: SegmentKind]
  removeSegment: [segmentId: string]
  moveSegment: [segmentId: string]
  remove: []
  note: [text: string]
  noteFocus: []
  product: [layerId: string]
  products: []
  fold: []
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
const rows = computed(() => quickProductRows(props.win))
const missingProducts = computed(() => rows.value.filter((row) => row.missing).length)
/** "120 × 260 · Marka Model": ölçü ve seçili kumaş ya da model (çiftte ikisi de). */
function detail(row: QuickProductRow): string {
  const known = props.catalog
  const names = known
    ? row.layers.map(
        (layer) => layerFabricLines(layer.pricing, known.fabrics, known.productVariants).name,
      )
    : []
  return [row.size, [...new Set(names.filter((name) => name !== null))].join(', ')]
    .filter(Boolean)
    .join(' · ')
}
const productTotal = computed(() =>
  props.win.productLayers
    .filter((layer) => layer.included)
    .reduce((sum, layer) => sum + layerTotal(layer), 0),
)
const choosing = computed(() => props.field?.kind === 'done')
const listOpen = computed(() => !props.collapsed || choosing.value)

// Ürün seçilirken eklenenler tuş takımının üstünde görünür kalır.
const addButton = ref<HTMLElement | null>(null)
watch(
  () => choosing.value && props.win.productLayers.length,
  (visible) => {
    if (visible !== false)
      void nextTick(() => addButton.value?.scrollIntoView({ block: 'nearest' }))
  },
  { flush: 'post' },
)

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
          <template v-if="!readOnly && win.widthSegments.length > 1">
            <span v-if="index === 0" class="size-11 shrink-0" aria-hidden="true" />
            <Button
              v-else
              variant="ghost"
              size="icon"
              class="text-muted-foreground size-11"
              :aria-label="$t('records.measureEdit.structure.moveUp', { n: index + 1 })"
              @click="$emit('moveSegment', segment.id)"
            >
              <ArrowUp class="size-5" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="text-muted-foreground -mr-2 size-11"
              :aria-label="$t('records.measureEdit.structure.deleteSegment', { n: index + 1 })"
              @click="$emit('removeSegment', segment.id)"
            >
              <X class="size-5" aria-hidden="true" />
            </Button>
          </template>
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

    <div class="mt-3">
      <button
        v-if="rows.length > 0"
        type="button"
        class="focus-visible:ring-ring flex min-h-11 w-full items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-3"
        :aria-expanded="listOpen"
        @click="$emit('fold')"
      >
        <span class="font-bold">{{ $t('light.measure.products') }} ({{ rows.length }})</span>
        <span
          class="ml-auto text-sm font-semibold"
          :class="
            missingProducts > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
          "
        >
          <template v-if="missingProducts > 0">
            {{ $t('light.measure.productSizeMissing', { n: missingProducts }) }}
          </template>
          <template v-else-if="productTotal > 0">{{ formatMoney(productTotal) }}</template>
        </span>
        <ChevronRight
          class="text-muted-foreground size-5 shrink-0 transition-transform"
          :class="listOpen && 'rotate-90'"
          aria-hidden="true"
        />
      </button>
      <ul v-if="listOpen && rows.length > 0" class="divide-y border-y">
        <li v-for="row in rows" :key="row.id">
          <button
            type="button"
            class="focus-visible:ring-ring flex min-h-12 w-full items-center gap-2 py-1.5 text-left outline-none focus-visible:ring-3"
            data-testid="product-row"
            @click="$emit('product', row.id)"
          >
            <span class="min-w-0 flex-1 break-words">
              <span class="block font-semibold">{{ row.label }}</span>
              <span v-if="detail(row)" class="text-muted-foreground block text-sm">
                {{ detail(row) }}
              </span>
            </span>
            <span
              class="shrink-0 text-sm font-semibold tabular-nums"
              :class="row.missing ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'"
            >
              {{
                !row.included
                  ? $t('light.measure.notIncluded')
                  : row.missing
                    ? $t('light.measure.enterSize')
                    : row.total > 0
                      ? formatMoney(row.total)
                      : ''
              }}
            </span>
            <ChevronRight class="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <div v-if="!readOnly && listOpen" ref="addButton" class="scroll-mb-2 pt-2">
        <Button
          variant="secondary"
          class="h-11 px-3"
          :class="choosing && 'ring-primary ring-2'"
          :aria-expanded="choosing"
          @click="$emit('products')"
        >
          <Plus aria-hidden="true" />{{ $t('light.measure.addProduct') }}
        </Button>
      </div>
    </div>

    <div v-if="!readOnly || win.note" class="mt-3" @focusin="$emit('noteFocus')">
      <MeasureNote
        :model-value="win.note"
        :label="$t('records.measureEdit.windowNote')"
        :disabled="readOnly"
        @commit="(note) => $emit('note', note)"
      />
    </div>
  </section>
</template>
