<script setup lang="ts">
/**
 * Sabit genişlikli içeriği (A4 kâğıt) ekrana sığdırır; iki parmakla büyür, çift dokunma sığdırır/büyütür. Kaydırma
 * tarayıcının kendisinde. İçerik dokunmayı almaz (iframe olayları dışarı vermez).
 */
const props = defineProps<{ contentWidth: number }>()

const GAP_PX = 16
const MAX_SCALE = 3
const DOUBLE_TAP_MS = 320
const DOUBLE_TAP_SCALE = 1.3

const viewport = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const { width: viewportWidth } = useElementSize(viewport)
const { height: contentHeight } = useElementSize(content)

const fitScale = computed(() => Math.max(0.1, (viewportWidth.value - GAP_PX) / props.contentWidth))
/** `null`: sığdırılmış. */
const zoom = ref<number | null>(null)
const scale = computed(() => zoom.value ?? fitScale.value)

/** Ölçeği değiştirir; (x, y) noktası (görünen alanda) yerinde kalır. */
async function setScale(next: number, x: number, y: number): Promise<void> {
  const el = viewport.value
  if (!el) return
  const before = scale.value
  const after = Math.min(MAX_SCALE, Math.max(fitScale.value, next))
  const left = ((el.scrollLeft + x) * after) / before - x
  const top = ((el.scrollTop + y) * after) / before - y
  zoom.value = after <= fitScale.value + 0.01 ? null : after
  await nextTick()
  el.scrollLeft = left
  el.scrollTop = top
}

function point(clientX: number, clientY: number) {
  const box = viewport.value!.getBoundingClientRect()
  return { x: clientX - box.left, y: clientY - box.top }
}

const distance = (touches: TouchList) =>
  Math.hypot(touches[0]!.clientX - touches[1]!.clientX, touches[0]!.clientY - touches[1]!.clientY)

let pinch: { distance: number; scale: number } | null = null

useEventListener(viewport, 'touchstart', (event: TouchEvent) => {
  if (event.touches.length === 2) {
    pinch = { distance: distance(event.touches), scale: scale.value }
  }
})
useEventListener(
  viewport,
  'touchmove',
  (event: TouchEvent) => {
    if (!pinch || event.touches.length !== 2) return
    event.preventDefault()
    const [a, b] = [event.touches[0]!, event.touches[1]!]
    const middle = point((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    void setScale((pinch.scale * distance(event.touches)) / pinch.distance, middle.x, middle.y)
  },
  { passive: false },
)
useEventListener(viewport, ['touchend', 'touchcancel'], () => (pinch = null))

let lastTap = 0
function tap(event: MouseEvent): void {
  if (event.timeStamp - lastTap >= DOUBLE_TAP_MS) {
    lastTap = event.timeStamp
    return
  }
  lastTap = 0
  const { x, y } = point(event.clientX, event.clientY)
  void setScale(zoom.value === null ? DOUBLE_TAP_SCALE : fitScale.value, x, y)
}
</script>

<template>
  <div ref="viewport" class="h-full touch-pan-x touch-pan-y overflow-auto" @click="tap">
    <div
      class="mx-auto my-2 overflow-hidden"
      :style="{ width: `${contentWidth * scale}px`, height: `${contentHeight * scale}px` }"
    >
      <div
        ref="content"
        class="pointer-events-none origin-top-left"
        :style="{ width: `${contentWidth}px`, transform: `scale(${scale})` }"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
