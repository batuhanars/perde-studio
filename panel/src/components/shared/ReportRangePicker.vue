<script setup lang="ts">
import type { DateRange } from '@shared/domain/archiveSearch'
import { reportPresetRange, type ReportPreset } from '@shared/domain/report'

/** Rapor aralığı (Web Rapor §2): tabletle aynı hazır aralıklar ve takvimden aralık. */
const props = defineProps<{ today: string }>()
const range = defineModel<DateRange>('range', { required: true })

const PRESETS: ReportPreset[] = ['thisMonth', 'lastMonth', 'thisYear']

function isActive(preset: ReportPreset): boolean {
  const target = reportPresetRange(preset, props.today)
  return target.from === range.value.from && target.to === range.value.to
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
    <div class="flex flex-wrap gap-2" role="group" :aria-label="$t('report.rangeLabel')">
      <Button
        v-for="preset in PRESETS"
        :key="preset"
        type="button"
        size="sm"
        :variant="isActive(preset) ? 'default' : 'outline'"
        :aria-pressed="isActive(preset)"
        @click="range = reportPresetRange(preset, today)"
      >
        {{ $t(`report.preset.${preset}`) }}
      </Button>
    </div>
    <DateRangePicker size="sm" :range="range" @update:range="$event && (range = $event)" />
  </div>
</template>
