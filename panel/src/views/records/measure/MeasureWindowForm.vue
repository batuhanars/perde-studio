<script setup lang="ts">
import { formatMeasurement, segmentLabel, totalWidth } from '@shared/domain/measurement'
import type { SegmentKind, Window } from '@shared/domain/types'
import MeasureNumberInput from './MeasureNumberInput.vue'

/**
 * Seçili pencerenin ölçüleri (Web D4a3): genişlik parçaları (cam/duvar + genişlik), sol/sağ yükseklik, toplam.
 * Ekleme/silme/sıra değiştirme yok (D4b). Parça seçimi çizimle eşleşir: çizimde tıklanan parçanın kutusuna odaklanır.
 */
const props = defineProps<{
  window: Window
  readOnly: boolean
  selectedSegmentId: string | null
}>()
const emit = defineEmits<{
  width: [segmentId: string, value: number | null]
  kind: [segmentId: string, kind: SegmentKind]
  height: [side: 'left' | 'right', value: number | null]
  select: [segmentId: string]
}>()

const widthInputs = ref<Record<string, InstanceType<typeof MeasureNumberInput> | null>>({})
const KINDS: SegmentKind[] = ['wall', 'glass']

watch(
  () => props.selectedSegmentId,
  async (id) => {
    if (id === null) return
    await nextTick()
    widthInputs.value[id]?.focus()
  },
)

function setInput(id: string, component: unknown): void {
  widthInputs.value[id] = component as InstanceType<typeof MeasureNumberInput> | null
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
        class="grid grid-cols-[6rem_1fr] items-start gap-2 rounded-lg border p-2"
        :class="segment.id === selectedSegmentId ? 'border-primary bg-primary/5' : ''"
        @focusin="emit('select', segment.id)"
      >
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
          :ref="(component) => setInput(segment.id, component)"
          :model-value="segment.width"
          :label="`${segmentLabel(segment)} ${index + 1} ${$t('records.measureEdit.width')}`"
          :disabled="readOnly"
          suffix="cm"
          @commit="(value) => emit('width', segment.id, value)"
        />
      </li>
    </ul>

    <div class="grid grid-cols-2 gap-2">
      <label class="space-y-1 text-sm">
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
      <label class="space-y-1 text-sm">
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
