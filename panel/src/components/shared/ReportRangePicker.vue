<script setup lang="ts">
import { normalizeDateRange, type DateRange } from '@shared/domain/archiveSearch'
import { formatReportRange, reportPresetRange, type ReportPreset } from '@shared/domain/report'

/** Rapor aralığı (Web Rapor §2): tabletle aynı hazır aralıklar ve iki tarih. */
const props = defineProps<{ today: string }>()
const range = defineModel<DateRange>('range', { required: true })

const PRESETS: ReportPreset[] = ['thisMonth', 'lastMonth', 'thisYear']

function isActive(preset: ReportPreset): boolean {
  const target = reportPresetRange(preset, props.today)
  return target.from === range.value.from && target.to === range.value.to
}

/** Yazılırken ara değerler (yıl 0002 gibi) aralığa geçmez. */
function setDay(end: 'from' | 'to', value: string | number): void {
  const day = String(value)
  if (!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(day)) return
  const next = { ...range.value, [end]: day }
  range.value = normalizeDateRange(next.from, next.to)
}
</script>

<template>
  <div class="space-y-2">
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
      <div class="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          class="w-auto"
          :aria-label="$t('records.range.from')"
          :model-value="range.from"
          @update:model-value="setDay('from', $event)"
        />
        <span class="text-muted-foreground" aria-hidden="true">–</span>
        <Input
          type="date"
          class="w-auto"
          :aria-label="$t('records.range.to')"
          :model-value="range.to"
          @update:model-value="setDay('to', $event)"
        />
      </div>
    </div>
    <p class="text-muted-foreground text-sm">{{ formatReportRange(range) }}</p>
  </div>
</template>
