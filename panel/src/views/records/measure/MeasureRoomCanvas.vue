<script setup lang="ts">
import { Maximize, Minus, Plus } from 'lucide-vue-next'
import type { ShopSettings } from '@shared/domain/catalog'
import { windowSketch } from '@shared/domain/document'
import type { Room } from '@shared/domain/types'
import { windowSketchSvg } from '@shared/documents/windowSketch'
import { roomCanvasLayout } from '@shared/drawing/roomCanvasLayout'
import { REFERENCE_WINDOW_BOX_DP } from '@shared/drawing/windowBox'
import { useCanvasPanZoom } from '@/composables/useCanvasPanZoom'

/**
 * Oda tuvali (Web D5b): seçili odanın BÜTÜN pencereleri tablet tuvalindeki yerleşimle (`roomCanvasLayout`) tek sahnede,
 * `@panzoom/panzoom` ile kaydırılır ve yakınlaştırılır. Çizim `windowSketchSvg(..., { variant: 'screen' })` (PDF ile aynı
 * kod, kenarlıksız cam). Pencereye tıklamak onu seçer. Oda değişince otomatik sığdırılır.
 */
const props = defineProps<{
  room: Room | null
  shop: ShopSettings
  selectedWindowId: string | null
}>()
const emit = defineEmits<{ selectWindow: [windowId: string] }>()

const viewport = ref<HTMLElement | null>(null)
const scene = ref<HTMLElement | null>(null)
const { spaceDown, zoomIn, zoomOut, fit, wasDrag } = useCanvasPanZoom(viewport, scene)

const layout = computed(() => roomCanvasLayout(props.room?.windows ?? [], REFERENCE_WINDOW_BOX_DP))
const boxes = computed(() =>
  (props.room?.windows ?? []).map((win, index) => {
    const item = layout.value.items[index]
    return {
      id: win.id,
      number: index + 1,
      left: item.x - layout.value.bounds.x,
      top: item.y - layout.value.bounds.y,
      width: item.width,
      height: item.height,
      svg: windowSketchSvg(windowSketch(win, props.shop.ribbonSpacingCm), { variant: 'screen' }),
    }
  }),
)

function fitAll(): void {
  fit(layout.value.bounds.width, layout.value.bounds.height)
}

// Oda değişince (ve ilk açılışta) sığdır; sahne boyutu DOM'a yansısın diye bir tik beklenir.
watch(
  () => props.room?.id,
  async () => {
    await nextTick()
    fitAll()
  },
  { flush: 'post' },
)
// Panzoom kendi başlangıç dönüşümünü bir sonraki görev turunda uygular; ilk sığdırma ondan sonra yapılmalı.
onMounted(() => {
  setTimeout(fitAll, 0)
})

function onWindowClick(event: MouseEvent, windowId: string): void {
  if (wasDrag(event)) return
  emit('selectWindow', windowId)
}
</script>

<template>
  <div
    ref="viewport"
    role="application"
    :aria-label="$t('records.measureEdit.canvas.label')"
    class="relative size-full touch-none overflow-hidden bg-white select-none"
    :class="spaceDown ? 'cursor-grab' : ''"
    data-testid="measure-canvas"
  >
    <div
      ref="scene"
      class="absolute top-0 left-0"
      :style="{ width: `${layout.bounds.width}px`, height: `${layout.bounds.height}px` }"
    >
      <div
        v-for="box in boxes"
        :key="box.id"
        class="absolute rounded-lg"
        :class="box.id === selectedWindowId ? 'ring-primary/60 ring-2 ring-offset-2' : ''"
        :style="{
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
        }"
        :data-window-id="box.id"
        @click="onWindowClick($event, box.id)"
      >
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="size-full [&>svg]:size-full" v-html="box.svg" />
      </div>
    </div>

    <p
      v-if="boxes.length === 0"
      class="text-muted-foreground pointer-events-none absolute inset-0 grid place-items-center text-sm"
    >
      {{ $t('records.measureEdit.canvas.empty') }}
    </p>

    <div
      class="panzoom-exclude absolute right-3 bottom-3 flex flex-col gap-1 rounded-lg border bg-white p-1 shadow-sm"
    >
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="$t('records.measureEdit.canvas.zoomIn')"
        @click="zoomIn"
      >
        <Plus />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="$t('records.measureEdit.canvas.zoomOut')"
        @click="zoomOut"
      >
        <Minus />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="$t('records.measureEdit.canvas.fit')"
        :title="$t('records.measureEdit.canvas.fit')"
        @click="fitAll"
      >
        <Maximize />
      </Button>
    </div>
  </div>
</template>
