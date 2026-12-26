<script setup lang="ts">
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

/**
 * Panel tutamağı (Web D6, tablet `PanelHandle`): 36 × 56, panelin tuvale bakan kenarında; açıkken kenara ortalı,
 * kapalıyken ekran kenarına yaslı. Konumu üst bileşen verir (`edge`: tutamağın bakan kenarının `left`/`right` değeri).
 */
const props = defineProps<{ side: 'left' | 'right'; open: boolean; edge: string }>()
const emit = defineEmits<{ toggle: [] }>()

const label = computed(() => {
  const key = props.side === 'left' ? 'roomList' : 'properties'
  return props.open
    ? `records.measureEdit.handles.${key}Close`
    : `records.measureEdit.handles.${key}Open`
})
const pointsRight = computed(() => (props.side === 'left') === !props.open)
</script>

<template>
  <button
    type="button"
    class="border-line-strong hover:bg-accent focus-visible:ring-ring bg-card text-text-secondary absolute top-4 z-20 grid h-14 w-9 place-items-center rounded-[10px] border shadow-[0_2px_6px_rgb(20_32_31/0.12)] outline-none focus-visible:ring-3"
    :style="side === 'left' ? { left: edge } : { right: edge }"
    :aria-label="$t(label)"
    :data-tip="$t(label)"
    :aria-expanded="open"
    :data-testid="`panel-handle-${side}`"
    @click="emit('toggle')"
  >
    <ChevronRight v-if="pointsRight" class="size-5" />
    <ChevronLeft v-else class="size-5" />
  </button>
</template>
