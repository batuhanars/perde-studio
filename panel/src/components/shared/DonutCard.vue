<script setup lang="ts">
import '@/lib/chart-register'
import { Doughnut } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import { usePreferredReducedMotion } from '@vueuse/core'
import { INTRO_MS, UPDATE_MS } from '@/lib/motion'

export interface DonutSegment {
  label: string
  value: number
  /** Renk değişkeni (`--chart-1`). */
  color: string
}

const props = defineProps<{
  title: string
  subtitle?: string
  segments: DonutSegment[]
  /** Ortadaki toplamın altındaki ad. */
  totalLabel: string
  emptyText: string
}>()

const { isDark } = useTheme()
const motion = usePreferredReducedMotion()
const intro = ref(true)
watch(
  () => JSON.stringify([props.segments, isDark.value]),
  () => {
    intro.value = false
  },
)

const total = computed(() => props.segments.reduce((sum, segment) => sum + segment.value, 0))
const formatCount = (value: number) => String(Math.round(value))
const share = (value: number) => (total.value > 0 ? Math.round((value / total.value) * 100) : 0)

const chart = computed(() => {
  // Renkler CSS değişkenlerinden okunur; tema değişince yeniden okunsun diye bağımlılık açıkça kurulur.
  void isDark.value
  const styles = getComputedStyle(document.documentElement)
  const color = (name: string) => styles.getPropertyValue(name).trim()
  const data: ChartData<'doughnut'> = {
    labels: props.segments.map((segment) => segment.label),
    datasets: [
      {
        data: props.segments.map((segment) => segment.value),
        backgroundColor: props.segments.map((segment) => color(segment.color)),
        borderColor: color('--card'),
        borderWidth: 2,
      },
    ],
  }
  const options: ChartOptions<'doughnut'> = {
    cutout: '74%',
    responsive: true,
    maintainAspectRatio: false,
    animation:
      motion.value === 'reduce'
        ? false
        : { duration: intro.value ? INTRO_MS : UPDATE_MS, easing: 'easeOutCubic' },
    plugins: { legend: { display: false } },
  }
  return { data, options }
})
</script>

<template>
  <Card class="min-w-0 gap-4 p-5">
    <div>
      <h2 class="text-foreground text-sm font-semibold">{{ title }}</h2>
      <p v-if="subtitle" class="text-muted-foreground mt-0.5 text-xs">{{ subtitle }}</p>
    </div>
    <EmptyState v-if="total === 0" bare :text="emptyText" />
    <div v-else class="flex flex-1 flex-wrap items-center justify-center gap-x-6 gap-y-4">
      <div class="relative size-36 shrink-0" aria-hidden="true">
        <Doughnut
          :key="isDark ? 'dark' : 'light'"
          class="relative z-10"
          :data="chart.data"
          :options="chart.options"
        />
        <div class="absolute inset-0 flex flex-col items-center justify-center">
          <span class="text-foreground text-2xl font-bold tabular-nums">
            <AnimatedNumber :value="total" :format="formatCount" />
          </span>
          <span class="text-muted-foreground text-xs">{{ totalLabel }}</span>
        </div>
      </div>
      <ul class="min-w-44 flex-1 space-y-3">
        <li
          v-for="segment in segments"
          :key="segment.label"
          class="flex items-center gap-2 text-sm"
        >
          <span
            class="size-2.5 shrink-0 rounded-full"
            :style="{ backgroundColor: `var(${segment.color})` }"
            aria-hidden="true"
          />
          <span class="text-muted-foreground flex-1">{{ segment.label }}</span>
          <span class="text-foreground font-semibold tabular-nums">{{ segment.value }}</span>
          <span class="text-muted-foreground w-10 text-right text-xs tabular-nums">
            %{{ share(segment.value) }}
          </span>
        </li>
      </ul>
    </div>
  </Card>
</template>
