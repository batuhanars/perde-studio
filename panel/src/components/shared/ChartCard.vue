<script setup lang="ts">
import '@/lib/chart-register'
import { Bar } from 'vue-chartjs'
import type { ChartData, ChartOptions, Plugin } from 'chart.js'
import { usePreferredReducedMotion } from '@vueuse/core'
import { formatMoney } from '@/lib/format'
import { INTRO_MS, UPDATE_MS } from '@/lib/motion'

/** Seri renk yuvası: 1 ciro / tek serili grafikler, 2 alınan ödeme (`--chart-1` / `--chart-2`). */
export interface ChartSeries {
  label: string
  values: number[]
  slot: 1 | 2
  /** Çubuk başına renk değişkeni (`--chart-warning`); verilmezse serinin rengi. */
  colors?: string[]
}

const props = defineProps<{
  title: string
  subtitle?: string
  labels: string[]
  series: ChartSeries[]
  /** Yatay çubuk. */
  horizontal?: boolean
  /** Etiket başına ek bilgi ("3 adet"): ipucunda ve tabloda. */
  notes?: string[]
  /** Ekran okuyucu özeti. */
  summary: string
  emptyText: string
  height?: string
}>()

const { isDark } = useTheme()

const empty = computed(() => props.series.every((s) => s.values.every((v) => v === 0)))
// Tema değişince grafik yeniden kurulur, renkler CSS değişkenlerinden yeniden okunur.
const chartKey = computed(() => (isDark.value ? 'dark' : 'light'))

// Sütunlar yalnız ilk açılışta tabandan yükselir; veri değişince eskisinden yenisine kısa geçer.
// Tema değişince grafik yeniden kurulur ve kıpırdamaz (`still`).
const motion = usePreferredReducedMotion()
const phase = ref<'intro' | 'update' | 'still'>('intro')
watch(isDark, () => {
  phase.value = 'still'
})
watch(
  () => JSON.stringify([props.labels, props.series.map((s) => s.values)]),
  () => {
    phase.value = 'update'
  },
)
const animation = computed(() => {
  if (motion.value === 'reduce' || phase.value === 'still') return false
  return {
    duration: phase.value === 'intro' ? INTRO_MS : UPDATE_MS,
    easing: 'easeOutCubic' as const,
  }
})

const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })

/** Yan yana seriler (dikey): çubuk en çok bu kadar kalın, çiftin arasında 2 px, kategoriler arası boş. */
const PAIR_BAR_PX = 18
const PAIR_GAP_PX = 2
const PAIR_MAX_SHARE = 0.7

const paired = computed(() => !props.horizontal && props.series.length > 1)

// `maxBarThickness` çubuğu kendi yuvasında ortalayıp çifti ayırır: bunun yerine kategorinin kullanılan payı genişliğe
// göre ayarlanır, çubuklar payı tam doldurur.
const pairPlugin: Plugin<'bar'> = {
  id: 'adjacent-pair',
  beforeDatasetsUpdate(instance) {
    if (!paired.value) return
    const band = (instance.chartArea?.width ?? instance.width) / Math.max(1, props.labels.length)
    const wanted = props.series.length * (PAIR_BAR_PX + PAIR_GAP_PX)
    for (const dataset of instance.data.datasets) {
      dataset.categoryPercentage = Math.min(PAIR_MAX_SHARE, wanted / band)
      dataset.barPercentage = 1
    }
  },
}

const chart = computed(() => {
  // Renkler CSS değişkenlerinden okunur; tema değişince yeniden okunsun diye bağımlılık açıkça kurulur.
  void isDark.value
  const styles = getComputedStyle(document.documentElement)
  const color = (name: string) => styles.getPropertyValue(name).trim()
  const text = color('--muted-foreground')
  const grid = color('--line-soft')
  const radius = props.horizontal ? { topRight: 4, bottomRight: 4 } : { topLeft: 4, topRight: 4 }

  const data: ChartData<'bar'> = {
    labels: props.labels,
    datasets: props.series.map((s) => ({
      label: s.label,
      data: s.values,
      backgroundColor: s.colors?.map(color) ?? color(`--chart-${s.slot}`),
      // Saydam kenarlık: yan yana sütunlar arasında 2 px boşluk (`PAIR_GAP_PX`).
      borderColor: 'transparent',
      borderWidth: props.horizontal ? { top: 1, bottom: 1 } : { left: 1, right: 1 },
      borderRadius: radius,
      maxBarThickness: paired.value ? undefined : PAIR_BAR_PX,
    })),
  }

  const valueAxis = {
    beginAtZero: true,
    grid: { color: grid },
    border: { display: false },
    ticks: { color: text, font: { size: 11 }, callback: (v: unknown) => compact.format(Number(v)) },
  }
  const categoryAxis = {
    grid: { display: false },
    border: { color: grid },
    ticks: { color: text, font: { size: 11 } },
  }

  const options: ChartOptions<'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: animation.value,
    // Üzerine gelince vurgu anında (önceki davranış).
    transitions: { active: { animation: { duration: 0 } } },
    indexAxis: props.horizontal ? 'y' : 'x',
    interaction: { mode: 'index', intersect: false, axis: props.horizontal ? 'y' : 'x' },
    scales: props.horizontal
      ? { x: valueAxis, y: categoryAxis }
      : { x: categoryAxis, y: valueAxis },
    plugins: {
      legend: {
        display: props.series.length > 1,
        align: 'end',
        labels: {
          color: text,
          boxWidth: 7,
          boxHeight: 7,
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 12 },
        },
      },
      tooltip: {
        callbacks: {
          label: (item) => `${item.dataset.label}: ${formatMoney(Number(item.raw))}`,
          afterBody: (items) => props.notes?.[items[0]?.dataIndex ?? -1] ?? '',
        },
      },
    },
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
    <EmptyState v-if="empty" bare :text="emptyText" />
    <template v-else>
      <p class="sr-only">{{ summary }}</p>
      <div :class="['relative min-w-0', height ?? 'h-56']" aria-hidden="true">
        <Bar :key="chartKey" :data="chart.data" :options="chart.options" :plugins="[pairPlugin]" />
      </div>
      <details class="text-sm">
        <summary class="text-muted-foreground cursor-pointer select-none">
          {{ $t('charts.asTable') }}
        </summary>
        <div class="mt-2 overflow-x-auto">
          <table class="w-full tabular-nums">
            <thead>
              <tr class="text-muted-foreground border-b text-xs">
                <th class="py-1 pr-3 text-left font-medium" />
                <th v-for="s in series" :key="s.label" class="py-1 pl-3 text-right font-medium">
                  {{ s.label }}
                </th>
                <th v-if="notes" class="py-1 pl-3" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(label, i) in labels" :key="label" class="border-b last:border-0">
                <th class="py-1 pr-3 text-left font-normal">{{ label }}</th>
                <td v-for="s in series" :key="s.label" class="py-1 pl-3 text-right">
                  {{ formatMoney(s.values[i] ?? 0) }}
                </td>
                <td v-if="notes" class="text-muted-foreground py-1 pl-3 text-right">
                  {{ notes[i] }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
  </Card>
</template>
