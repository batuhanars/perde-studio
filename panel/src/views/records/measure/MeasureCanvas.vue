<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import { windowSketch } from '@shared/domain/document'
import type { Window } from '@shared/domain/types'
import { windowSketchSvg } from '@shared/documents/windowSketch'

/**
 * Düzenleyicinin çizimi (Web D4a3): salt okunur görünümle AYNI SVG (`windowSketchSvg`, tablet PDF'i ile ortak).
 * Parçalar SVG'de kimliksiz; ⊓ çizgileri (`data-piece`) genişlik parçalarıyla aynı sırada gelir. Yüklenince her ⊓'nun
 * genişliğinde saydam bir tıklama alanı eklenir (paylaşılan SVG'ye dokunulmaz, PDF çıktısı değişmez); tıklayınca
 * `select` parça kimliğiyle çıkar, seçili parça vurgulanır.
 */
const props = defineProps<{
  window: Window
  shop: ShopSettings
  selectedSegmentId: string | null
}>()
const emit = defineEmits<{ select: [segmentId: string] }>()

const SVG_NS = 'http://www.w3.org/2000/svg'
const host = ref<HTMLElement | null>(null)

const svg = computed(() => windowSketchSvg(windowSketch(props.window, props.shop.ribbonSpacingCm)))

function addHitAreas(): void {
  const root = host.value?.querySelector('svg')
  if (!root) return
  root.querySelectorAll('[data-hit]').forEach((el) => el.remove())
  const paths = [...root.querySelectorAll<SVGPathElement>('path[data-piece]')]
  const viewBox = root.viewBox.baseVal
  paths.forEach((path, index) => {
    const segment = props.window.widthSegments[index]
    if (!segment) return
    const box = path.getBBox()
    const rect = document.createElementNS(SVG_NS, 'rect')
    rect.setAttribute('x', String(box.x))
    rect.setAttribute('y', String(viewBox.y))
    rect.setAttribute('width', String(box.width))
    rect.setAttribute('height', String(viewBox.height))
    rect.setAttribute('data-hit', segment.id)
    const selected = segment.id === props.selectedSegmentId
    rect.setAttribute('fill', selected ? 'rgba(37,99,235,0.14)' : 'transparent')
    rect.setAttribute('stroke', selected ? 'rgb(37,99,235)' : 'none')
    rect.setAttribute('stroke-width', '1.5')
    rect.style.cursor = 'pointer'
    root.append(rect)
  })
}

function onClick(event: MouseEvent): void {
  const hit = (event.target as Element | null)?.closest('[data-hit]')
  const id = hit?.getAttribute('data-hit')
  if (id) emit('select', id)
}

watch(
  [svg, () => props.selectedSegmentId],
  async () => {
    await nextTick()
    addHitAreas()
  },
  { flush: 'post' },
)
onMounted(addHitAreas)
</script>

<template>
  <!-- Çizim PDF renkleriyle gelir; koyu temada okunsun diye kâğıt zemini her temada beyazdır. -->
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div
    ref="host"
    role="img"
    :aria-label="$t('records.order.measure.sketchLabel')"
    class="border-border w-full rounded-lg border bg-white p-4 [&>svg]:mx-auto [&>svg]:block [&>svg]:h-auto [&>svg]:max-h-[60vh] [&>svg]:w-full"
    @click="onClick"
    v-html="svg"
  />
</template>
