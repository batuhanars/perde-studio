<script setup lang="ts">
import { ArrowDown, ArrowUp, EllipsisVertical, Minus } from 'lucide-vue-next'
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
const SIDES = ['left', 'right'] as const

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

const missingWidths = computed(
  () => props.window.widthSegments.filter((segment) => segment.width === null).length,
)
const total = computed(() => totalWidth(props.window.widthSegments))
</script>

<template>
  <section class="@container space-y-3" :aria-label="$t('records.measureEdit.measures')">
    <h3
      class="text-text-label flex flex-wrap items-baseline gap-x-2 text-xs font-bold tracking-[0.1em] uppercase"
    >
      {{ $t('records.measureEdit.structure.segmentsHeading', { n: window.widthSegments.length }) }}
      <span v-if="missingWidths > 0" class="text-eksik-text tracking-normal normal-case">
        · {{ $t('records.measureEdit.structure.missingCount', { n: missingWidths }) }}
      </span>
      <span class="ml-auto text-[11px] font-medium tracking-normal normal-case">
        {{ $t('records.measureEdit.structure.fromCanvas') }}
      </span>
    </h3>
    <ul class="space-y-1.5">
      <li
        v-for="(segment, index) in window.widthSegments"
        :key="segment.id"
        class="rounded-[10px] border px-1.5 py-1"
        :ref="(el) => (rows[segment.id] = el as HTMLElement | null)"
        :class="
          segment.id === selectedSegmentId
            ? 'border-primary bg-primary/5'
            : 'border-row-border bg-row-bg text-foreground'
        "
        data-testid="segment-row"
        @focusin="emit('select', segment.id)"
      >
        <div class="stacked:flex-wrap flex min-h-11 items-center gap-1">
          <div v-if="!readOnly" class="stacked:order-1 flex shrink-0">
            <button
              type="button"
              class="text-muted-foreground hover:bg-accent grid size-8 place-items-center rounded-md disabled:opacity-30"
              :disabled="index === 0"
              :aria-label="$t('records.measureEdit.structure.moveUp', { n: index + 1 })"
              @click="emit('moveSegment', segment.id, 'up')"
            >
              <ArrowUp class="size-4" />
            </button>
            <button
              type="button"
              class="text-muted-foreground hover:bg-accent grid size-8 place-items-center rounded-md disabled:opacity-30"
              :disabled="index === window.widthSegments.length - 1"
              :aria-label="$t('records.measureEdit.structure.moveDown', { n: index + 1 })"
              @click="emit('moveSegment', segment.id, 'down')"
            >
              <ArrowDown class="size-4" />
            </button>
          </div>
          <span
            class="text-foreground stacked:basis-[calc(100%-6.5rem)] stacked:pl-2 min-w-0 flex-1 truncate text-sm font-semibold"
          >
            {{ segmentLabel(segment) }}
          </span>
          <div class="stacked:order-1 stacked:w-auto stacked:flex-1 w-24 shrink-0">
            <MeasureNumberInput
              :model-value="segment.width"
              :label="`${segmentLabel(segment)} ${index + 1} ${$t('records.measureEdit.width')}`"
              :disabled="readOnly"
              suffix="cm"
              @commit="(value) => emit('width', segment.id, value)"
            />
          </div>
          <DropdownMenu v-if="!readOnly">
            <DropdownMenuTrigger as-child>
              <button
                type="button"
                class="text-dashed-line hover:bg-accent grid size-8 shrink-0 place-items-center rounded-md"
                :aria-label="$t('records.measureEdit.structure.segmentMenu', { n: index + 1 })"
              >
                <EllipsisVertical class="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="canvas-light">
              <DropdownMenuItem @select="openNote(segment.id)">
                {{ noteMenuLabel(segment.note) }}
              </DropdownMenuItem>
              <DropdownMenuItem
                @select="emit('kind', segment.id, segment.kind === 'wall' ? 'glass' : 'wall')"
              >
                {{ $t('records.measureEdit.structure.changeKind') }}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            v-if="!readOnly"
            type="button"
            class="border-danger-border bg-danger-bg text-danger-fg grid size-8 shrink-0 place-items-center rounded-md border"
            :aria-label="$t('records.measureEdit.structure.deleteSegment', { n: index + 1 })"
            @click="emit('removeSegment', segment.id)"
          >
            <Minus class="size-4" />
          </button>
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

    <div v-if="!readOnly" class="grid grid-cols-2 gap-2">
      <button
        v-for="kind in KINDS"
        :key="kind"
        type="button"
        class="border-add-border bg-add-bg text-primary-hover hover:bg-accent focus-visible:ring-ring min-h-10 rounded-[10px] border-2 border-dashed text-sm font-bold outline-none focus-visible:ring-3"
        @click="emit('addSegment', kind)"
      >
        +
        {{
          $t(
            kind === 'wall'
              ? 'records.measureEdit.structure.addWallShort'
              : 'records.measureEdit.structure.addGlassShort',
          )
        }}
      </button>
    </div>

    <div class="space-y-1.5">
      <label
        v-for="side in SIDES"
        :key="side"
        :ref="(el) => (heightRows[side] = el as HTMLElement | null)"
        class="flex min-h-11 items-center justify-between gap-2 rounded-[10px] border px-3"
        :class="
          selectedHeight === side
            ? 'border-primary bg-primary/5'
            : 'border-row-border bg-row-bg text-foreground'
        "
        @focusin="emit('selectHeight', side)"
      >
        <span class="text-foreground text-sm font-semibold">
          {{
            $t(
              side === 'left'
                ? 'records.order.measure.leftHeight'
                : 'records.order.measure.rightHeight',
            )
          }}
        </span>
        <span class="w-24 shrink-0">
          <MeasureNumberInput
            :model-value="side === 'left' ? window.leftHeight : window.rightHeight"
            :label="
              $t(
                side === 'left'
                  ? 'records.order.measure.leftHeight'
                  : 'records.order.measure.rightHeight',
              )
            "
            :disabled="readOnly"
            suffix="cm"
            @commit="(value) => emit('height', side, value)"
          />
        </span>
      </label>
    </div>

    <p
      class="bg-primary-light border-primary-border text-foreground flex min-h-11 items-center justify-between rounded-[10px] border px-3 text-sm font-semibold"
    >
      {{ $t('records.order.measure.totalWidth') }}
      <span class="text-primary text-[25px] leading-none font-bold tabular-nums">
        {{ formatMeasurement(total) }}{{ total === null ? '' : ' cm' }}
      </span>
    </p>
  </section>
</template>
