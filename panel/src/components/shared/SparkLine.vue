<script setup lang="ts">
/** Kart altı mini eğilim çizgisi: süs, rakamlar asıl grafikte ve tabloda. */
const props = defineProps<{ points: number[] }>()

const WIDTH = 100
const HEIGHT = 32
const PADDING = 3

const line = computed(() => {
  const min = Math.min(...props.points)
  const span = Math.max(...props.points) - min || 1
  const step = WIDTH / Math.max(props.points.length - 1, 1)
  return props.points
    .map((point, i) => {
      const y = HEIGHT - PADDING - ((point - min) / span) * (HEIGHT - PADDING * 2)
      return `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')
})
</script>

<template>
  <svg
    v-if="points.length > 1"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    preserveAspectRatio="none"
    class="h-8 w-full"
    aria-hidden="true"
  >
    <path :d="`${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`" fill="currentColor" opacity="0.1" />
    <path
      :d="line"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linejoin="round"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>
