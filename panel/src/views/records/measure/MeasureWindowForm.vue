<script setup lang="ts">
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-vue-next'
import { formatMeasurement, segmentLabel, totalWidth } from '@shared/domain/measurement'
import { noteMenuLabel } from '@shared/domain/note'
import type { SegmentKind, Window } from '@shared/domain/types'
import MeasureNote from './MeasureNote.vue'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * Seçili pencerenin ölçüleri (Web D4a3): genişlik parçaları (cam/duvar + genişlik), sol/sağ yükseklik, toplam.
 * D4b: parça ekle (+ Duvar / + Cam), sil, yukarı/aşağı taşı, parça notu (onaylar üst bileşende). Parça seçimi çizimle eşleşir: çizimde tıklanan parçanın kutusuna odaklanır.
 */
const props = defineProps<{
  window: Window
  readOnly: boolean
  selectedSegmentId: string | null
  /** Tuvalde seçili yükseklik baloncuğu (D5c); formda vurgulanır. */
  selectedHeight?: 'left' | 'right' | null
}>()
const emit = defineEmits<{
  width: [segmentId: string, value: number | null]
  kind: [segmentId: string, kind: SegmentKind]
  height: [side: 'left' | 'right', value: number | null]
  select: [segmentId: string]
  selectHeight: [side: 'left' | 'right']
  addSegment: [kind: SegmentKind]
  removeSegment: [segmentId: string]
  moveSegment: [segmentId: string, direction: 'up' | 'down']
  note: [segmentId: string, text: string]
}>()

const rows = ref<Record<string, HTMLElement | null>>({})
const heightRows = ref<Record<string, HTMLElement | null>>({})
const KINDS: SegmentKind[] = ['wall', 'glass']

// Tuvalde seçilen ölçü formda vurgulanır ve görünür kılınır; odak tuvalde kalır (yerinde yazma için, D5c).
watch(
  () => [props.selectedSegmentId, props.selectedHeight] as const,
  async ([segmentId, side]) => {
    await nextTick()
    const row = segmentId !== null ? rows.value[segmentId] : side ? heightRows.value[side] : null
    row?.scrollIntoView({ block: 'nearest' })
  },
)

/** Notu açık satırlar: notu olan satır açık gelir; "Not Ekle" ile boş satır da açılır. */
const openNotes = ref<Set<string>>(new Set())
function noteOpen(segment: { id: string; note: string | null }): boolean {
  return segment.note !== null || openNotes.value.has(segment.id)
}
function openNote(id: string): void {
  openNotes.value = new Set(openNotes.value).add(id)
}

const total = computed(() => totalWidth(props.window.widthSegments))
</script>

<template>
  <section class="space-y-3" :aria-label="$t('records.measureEdit.measures')">
    <h3 class="text-foreground font-bold">{{ $t('records.measureEdit.measures') }}</h3>
    <ul class="space-y-2">
      <li
        v-for="(segment, index) in window.widthSegments"
        :key="segment.id"
        class="space-y-2 rounded-lg border p-2"
        :ref="(el) => (rows[segment.id] = el as HTMLElement | null)"
        :class="segment.id === selectedSegmentId ? 'border-primary bg-primary/5' : ''"
        @focusin="emit('select', segment.id)"
      >
        <div class="grid grid-cols-[6rem_1fr] items-start gap-2">
          <select
            :value="segment.kind"
            :disabled="readOnly"
            :aria-label="$t('records.measureEdit.segmentKind', { n: index + 1 })"
            class="border-input bg-background h-9 rounded-md border px-2 text-sm"
            @change="
              emit('kind', segment.id, ($event.target as HTMLSelectElement).value as SegmentKind)
            "
          >
            <option v-for="kind in KINDS" :key="kind" :value="kind">
              {{ segmentLabel({ kind }) }}
            </option>
          </select>
          <MeasureNumberInput
            :model-value="segment.width"
            :label="`${segmentLabel(segment)} ${index + 1} ${$t('records.measureEdit.width')}`"
            :disabled="readOnly"
            suffix="cm"
            @commit="(value) => emit('width', segment.id, value)"
          />
        </div>
        <div v-if="!readOnly" class="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            :disabled="index === 0"
            :aria-label="$t('records.measureEdit.structure.moveUp', { n: index + 1 })"
            @click="emit('moveSegment', segment.id, 'up')"
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            :disabled="index === window.widthSegments.length - 1"
            :aria-label="$t('records.measureEdit.structure.moveDown', { n: index + 1 })"
            @click="emit('moveSegment', segment.id, 'down')"
          >
            <ArrowDown />
          </Button>
          <Button v-if="!noteOpen(segment)" variant="ghost" size="sm" @click="openNote(segment.id)">
            {{ noteMenuLabel(segment.note) }}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            class="text-destructive ml-auto"
            :aria-label="$t('records.measureEdit.structure.deleteSegment', { n: index + 1 })"
            @click="emit('removeSegment', segment.id)"
          >
            <Trash2 />
          </Button>
        </div>
        <MeasureNote
          v-if="noteOpen(segment)"
          :model-value="segment.note"
          :label="`${segmentLabel(segment)} ${index + 1} ${$t('records.measureEdit.note')}`"
          :disabled="readOnly"
          @commit="(text) => emit('note', segment.id, text)"
        />
      </li>
    </ul>

    <div v-if="!readOnly" class="flex gap-2">
      <Button variant="outline" size="sm" @click="emit('addSegment', 'wall')">
        {{ $t('records.measureEdit.structure.addWall') }}
      </Button>
      <Button variant="outline" size="sm" @click="emit('addSegment', 'glass')">
        {{ $t('records.measureEdit.structure.addGlass') }}
      </Button>
    </div>

    <div class="grid grid-cols-2 gap-2">
      <label
        :ref="(el) => (heightRows.left = el as HTMLElement | null)"
        class="space-y-1 rounded-lg border border-transparent p-1 text-sm"
        :class="selectedHeight === 'left' ? 'border-primary bg-primary/5' : ''"
        @focusin="emit('selectHeight', 'left')"
      >
        <span class="text-muted-foreground text-xs font-bold uppercase">
          {{ $t('records.order.measure.leftHeight') }}
        </span>
        <MeasureNumberInput
          :model-value="window.leftHeight"
          :label="$t('records.order.measure.leftHeight')"
          :disabled="readOnly"
          suffix="cm"
          @commit="(value) => emit('height', 'left', value)"
        />
      </label>
      <label
        :ref="(el) => (heightRows.right = el as HTMLElement | null)"
        class="space-y-1 rounded-lg border border-transparent p-1 text-sm"
        :class="selectedHeight === 'right' ? 'border-primary bg-primary/5' : ''"
        @focusin="emit('selectHeight', 'right')"
      >
        <span class="text-muted-foreground text-xs font-bold uppercase">
          {{ $t('records.order.measure.rightHeight') }}
        </span>
        <MeasureNumberInput
          :model-value="window.rightHeight"
          :label="$t('records.order.measure.rightHeight')"
          :disabled="readOnly"
          suffix="cm"
          @commit="(value) => emit('height', 'right', value)"
        />
      </label>
    </div>

    <p class="text-muted-foreground text-sm">
      {{ $t('records.order.measure.totalWidth') }}:
      <span class="text-foreground font-semibold tabular-nums">
        {{ formatMeasurement(total) }}{{ total === null ? '' : ' cm' }}
      </span>
    </p>
  </section>
</template>
