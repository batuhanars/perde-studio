<script setup lang="ts">
import { TURKEY_VIEW_BOX, turkeyProvinces, type TurkeyProvince } from '@/lib/turkeyProvinces'

/** Türkiye il haritası (dashboard-template'ten): renk koyuluğu sayıya göre. Klavye ve ekran okuyucu yandaki il listesini kullanır. */
const props = defineProps<{
  /** Plaka kodu → sayı. Kaydı olmayan il boş renkte kalır. */
  values: Record<number, number>
  label: string
  format: (value: number) => string
  emptyText: string
}>()
const selected = defineModel<number | null>('selected', { default: null })

/** Sabit basamaklar: az firmada da anlamlı; `from` ve üstü bu koyulukta. */
const LEVELS = [
  { from: 1, label: '1', opacity: 0.45 },
  { from: 2, label: '2–4', opacity: 0.62 },
  { from: 5, label: '5–9', opacity: 0.8 },
  { from: 10, label: '10+', opacity: 1 },
]
const TOOLTIP_MARGIN = 80

const frame = useTemplateRef<HTMLElement>('frame')
const { elementX, elementY, elementWidth } = useMouseInElement(frame)
const hovered = ref<TurkeyProvince | null>(null)

const selectedPath = computed(() => turkeyProvinces.find((p) => p.plate === selected.value)?.path)
const tooltipStyle = computed(() => {
  const limit = Math.max(elementWidth.value - TOOLTIP_MARGIN, TOOLTIP_MARGIN)
  return {
    left: `${Math.min(Math.max(elementX.value, TOOLTIP_MARGIN), limit)}px`,
    top: `${elementY.value - 12}px`,
  }
})

function fillOpacity(plate: number): number {
  const value = props.values[plate] ?? 0
  return LEVELS.filter((level) => value >= level.from).at(-1)?.opacity ?? 1
}

/** Yalnız kaydı olan il seçilir. */
function toggle(plate: number): void {
  if (!props.values[plate]) return
  selected.value = selected.value === plate ? null : plate
}
</script>

<template>
  <div>
    <div ref="frame" class="relative" @mouseleave="hovered = null">
      <svg :viewBox="TURKEY_VIEW_BOX" role="img" :aria-label="label" class="block w-full">
        <path
          v-for="province in turkeyProvinces"
          :key="province.plate"
          :d="province.path"
          class="province stroke-card"
          :class="values[province.plate] ? 'fill-chart-1 cursor-pointer' : 'fill-line-soft'"
          :fill-opacity="fillOpacity(province.plate)"
          @mouseenter="hovered = province"
          @click="toggle(province.plate)"
        />
        <path v-if="hovered" :d="hovered.path" class="outline-path" stroke-width="1.5" />
        <path v-if="selectedPath" :d="selectedPath" class="outline-path" stroke-width="2.5" />
      </svg>
      <div
        v-if="hovered"
        class="bg-popover text-popover-foreground pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border px-3 py-2 text-xs whitespace-nowrap shadow-md"
        :style="tooltipStyle"
      >
        <p class="font-semibold">{{ hovered.name }}</p>
        <p class="text-muted-foreground tabular-nums">
          {{ values[hovered.plate] ? format(values[hovered.plate]) : emptyText }}
        </p>
      </div>
    </div>
    <ul
      class="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs"
      aria-hidden="true"
    >
      <li v-for="level in LEVELS" :key="level.from" class="flex items-center gap-1.5 tabular-nums">
        <span class="bg-chart-1 size-3 rounded-sm" :style="{ opacity: level.opacity }" />
        {{ level.label }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.province {
  stroke-width: 0.8;
  transition: fill-opacity 0.4s;
}
.fill-line-soft {
  fill: var(--line-soft);
}
.outline-path {
  fill: none;
  stroke: var(--foreground);
  stroke-linejoin: round;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .province {
    transition: none;
  }
}
</style>
