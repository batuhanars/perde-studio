<script setup lang="ts">
import { CircleHelp, Maximize, Minus, Plus, X } from 'lucide-vue-next'
import type { ShopSettings } from '@shared/domain/catalog'
import { windowSketch } from '@shared/domain/document'
import { formatMeasurement } from '@shared/domain/measurement'
import {
  measureTabOrder,
  sameMeasureTarget,
  type MeasureTarget,
} from '@shared/domain/measureTabOrder'
import type { Measurement, Room } from '@shared/domain/types'
import { windowSketchSvg } from '@shared/documents/windowSketch'
import { roomCanvasLayout } from '@shared/drawing/roomCanvasLayout'
import { REFERENCE_WINDOW_BOX_DP } from '@shared/drawing/windowBox'
import { parseMeasureInput } from '@shared/lib/measureInput'
import { useCanvasPanZoom } from '@/composables/useCanvasPanZoom'

/**
 * Oda tuvali (Web D5b + D5c): seçili odanın BÜTÜN pencereleri tablet tuvalindeki yerleşimle (`roomCanvasLayout`) tek
 * sahnede, `@panzoom/panzoom` ile kaydırılır ve yakınlaştırılır. Çizim `windowSketchSvg(..., { variant: 'screen' })`
 * (PDF ile aynı kod, kenarlıksız cam). Ölçü baloncukları (genişlik, yükseklik) SVG'deki kimlik özniteliklerinden bulunur;
 * üstlerine saydam tıklama alanları konur: tıklama seçer, çift tıklama ya da Enter yerinde yazar. Yazı kutusu sahnenin
 * içinde olduğundan yakınlaştırmayla doğru yere oturur. Giriş kuralları formla aynı (`parseMeasureInput`).
 */
const props = defineProps<{
  room: Room | null
  shop: ShopSettings
  selectedWindowId: string | null
  selectedTarget: MeasureTarget | null
  readOnly: boolean
}>()
const emit = defineEmits<{
  selectWindow: [windowId: string]
  selectTarget: [target: MeasureTarget]
  commitWidth: [windowId: string, segmentId: string, value: number | null]
  commitHeight: [windowId: string, side: 'left' | 'right', value: number | null]
}>()

interface Hotspot {
  target: MeasureTarget
  left: number
  top: number
  width: number
  height: number
}
/** Saydam tıklama alanının baloncuğun her yanından taşan payı (sahne px). */
const HOTSPOT_PAD_PX = 4
const EDITOR_MIN_WIDTH_PX = 72

const viewport = ref<HTMLElement | null>(null)
const scene = ref<HTMLElement | null>(null)
const { spaceDown, zoomIn, zoomOut, fit, wasDrag } = useCanvasPanZoom(viewport, scene)

const layout = computed(() => roomCanvasLayout(props.room?.windows ?? [], REFERENCE_WINDOW_BOX_DP))
const boxes = computed(() =>
  (props.room?.windows ?? []).map((win, index) => {
    const item = layout.value.items[index]
    return {
      id: win.id,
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

// --- Baloncuk alanları: SVG'deki `data-bubble` öğelerinin sahne koordinatındaki dikdörtgenleri ---
const hotspots = ref<Hotspot[]>([])

function measureHotspots(): void {
  const sceneEl = scene.value
  if (!sceneEl || sceneEl.offsetWidth === 0) return
  const sceneRect = sceneEl.getBoundingClientRect()
  // Ölçek DOM'dan okunur: panzoom dönüşümü bir kare sonra uygulayabilir.
  const k = sceneRect.width / sceneEl.offsetWidth || 1
  const found: Hotspot[] = []
  for (const box of sceneEl.querySelectorAll<HTMLElement>('[data-window-id]')) {
    const windowId = box.dataset.windowId ?? ''
    for (const el of box.querySelectorAll<SVGGElement>('[data-bubble]')) {
      const segmentId = el.getAttribute('data-segment-id')
      const side = el.getAttribute('data-height')
      const target: MeasureTarget | null =
        segmentId !== null
          ? { windowId, kind: 'width', segmentId }
          : side === 'left' || side === 'right'
            ? { windowId, kind: 'height', side }
            : null
      if (target === null) continue
      const r = el.getBoundingClientRect()
      found.push({
        target,
        left: (r.left - sceneRect.left) / k - HOTSPOT_PAD_PX,
        top: (r.top - sceneRect.top) / k - HOTSPOT_PAD_PX,
        width: r.width / k + 2 * HOTSPOT_PAD_PX,
        height: r.height / k + 2 * HOTSPOT_PAD_PX,
      })
    }
  }
  hotspots.value = found
}

watch(
  boxes,
  async () => {
    await nextTick()
    measureHotspots()
  },
  { flush: 'post' },
)

// Oda değişince sığdır; sahne boyutu DOM'a yansısın diye bir tik beklenir.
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
  setTimeout(() => {
    fitAll()
    measureHotspots()
  }, 0)
  void document.fonts?.ready.then(measureHotspots)
})

function onWindowClick(event: MouseEvent, windowId: string): void {
  if (wasDrag(event)) return
  viewport.value?.focus({ preventScroll: true })
  emit('selectWindow', windowId)
}

function onHotspotClick(event: MouseEvent, target: MeasureTarget): void {
  event.stopPropagation()
  if (wasDrag(event)) return
  viewport.value?.focus({ preventScroll: true })
  emit('selectTarget', target)
}

// --- Yerinde yazma ---
const editing = ref<MeasureTarget | null>(null)
const editText = ref('')
const editInvalid = ref(false)
const editInput = ref<HTMLInputElement | null>(null)
let editDone = false

function currentValue(target: MeasureTarget): Measurement | undefined {
  const win = props.room?.windows.find((w) => w.id === target.windowId)
  if (!win) return undefined
  if (target.kind === 'height') return target.side === 'left' ? win.leftHeight : win.rightHeight
  return win.widthSegments.find((s) => s.id === target.segmentId)?.width
}

const editorSpot = computed(() => {
  const target = editing.value
  if (target === null) return null
  const spot = hotspots.value.find((h) => sameMeasureTarget(h.target, target))
  if (!spot) return null
  return {
    left: spot.left + spot.width / 2,
    top: spot.top + spot.height / 2,
    width: Math.max(spot.width, EDITOR_MIN_WIDTH_PX),
  }
})

async function startEdit(target: MeasureTarget): Promise<void> {
  if (props.readOnly) return
  const value = currentValue(target)
  if (value === undefined) return
  emit('selectTarget', target)
  editing.value = target
  editText.value = value === null ? '' : formatMeasurement(value)
  editInvalid.value = false
  editDone = false
  await nextTick()
  editInput.value?.focus()
  editInput.value?.select()
}

function focusViewport(): void {
  viewport.value?.focus({ preventScroll: true })
}

function finishEdit(): void {
  editDone = true
  editing.value = null
}

/** Yazar. Geçersiz metinde kutu hatalı kalır ve hiçbir şey yazılmaz. */
function commitEdit(): boolean {
  const target = editing.value
  if (target === null) return true
  const result = parseMeasureInput(editText.value)
  if (!result.ok) {
    editInvalid.value = true
    return false
  }
  editInvalid.value = false
  if (result.value !== currentValue(target)) {
    if (target.kind === 'width')
      emit('commitWidth', target.windowId, target.segmentId, result.value)
    else emit('commitHeight', target.windowId, target.side, result.value)
  }
  return true
}

function moveEdit(direction: 1 | -1): void {
  const target = editing.value
  const room = props.room
  if (target === null || room === null) return
  const order = measureTabOrder(room)
  const next = order[order.findIndex((t) => sameMeasureTarget(t, target)) + direction]
  finishEdit()
  if (next === undefined) {
    focusViewport()
    return
  }
  void startEdit(next)
}

function onEditKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    event.preventDefault()
    if (!commitEdit()) return
    finishEdit()
    focusViewport()
  } else if (event.key === 'Tab') {
    event.preventDefault()
    if (commitEdit()) moveEdit(event.shiftKey ? -1 : 1)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    finishEdit()
    focusViewport()
  }
}

function onEditBlur(): void {
  if (editDone) return
  if (commitEdit()) finishEdit()
}

// Düzenlenen ölçü ortadan kalktıysa (pencere/parça silindi) kutu kapanır.
watch(
  () => props.room,
  () => {
    if (editing.value !== null && currentValue(editing.value) === undefined) finishEdit()
  },
)
watch(
  () => props.readOnly,
  (readOnly) => {
    if (readOnly && editing.value !== null) finishEdit()
  },
)

function onViewportKeydown(event: KeyboardEvent): void {
  if (event.target !== viewport.value) return
  if (event.key === 'Enter' && props.selectedTarget !== null) {
    event.preventDefault()
    void startEdit(props.selectedTarget)
  }
}

const helpOpen = ref(false)
const SHORTCUT_KEYS = [
  'pan',
  'zoom',
  'scroll',
  'select',
  'edit',
  'commit',
  'next',
  'cancel',
] as const

function targetLabel(
  target: MeasureTarget | null,
  t: (key: string, args?: object) => string,
): string {
  if (target === null) return ''
  if (target.kind === 'height') {
    return t(
      target.side === 'left'
        ? 'records.measureEdit.canvas.heightLeft'
        : 'records.measureEdit.canvas.heightRight',
    )
  }
  const index = props.room?.windows
    .find((w) => w.id === target.windowId)
    ?.widthSegments.findIndex((s) => s.id === target.segmentId)
  return t('records.measureEdit.canvas.widthLabel', { n: (index ?? 0) + 1 })
}
const { t } = useI18n()
</script>

<template>
  <div
    ref="viewport"
    role="application"
    tabindex="0"
    :aria-label="$t('records.measureEdit.canvas.label')"
    class="relative size-full touch-none overflow-hidden bg-white outline-none select-none focus-visible:ring-2 focus-visible:ring-inset"
    :class="[spaceDown ? 'cursor-grab' : '', 'ring-primary/40']"
    data-testid="measure-canvas"
    @keydown="onViewportKeydown"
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

      <button
        v-for="spot in hotspots"
        :key="
          spot.target.windowId +
          (spot.target.kind === 'width' ? spot.target.segmentId : spot.target.side)
        "
        type="button"
        tabindex="-1"
        class="hover:border-primary/40 absolute cursor-pointer rounded-md border-2 border-transparent"
        :class="
          sameMeasureTarget(spot.target, selectedTarget) ? 'border-primary! bg-primary/10' : ''
        "
        :style="{
          left: `${spot.left}px`,
          top: `${spot.top}px`,
          width: `${spot.width}px`,
          height: `${spot.height}px`,
        }"
        :aria-label="
          $t('records.measureEdit.canvas.editMeasure', { label: targetLabel(spot.target, t) })
        "
        data-testid="measure-hotspot"
        @click="onHotspotClick($event, spot.target)"
        @dblclick.stop="startEdit(spot.target)"
      />

      <input
        v-if="editing && editorSpot"
        ref="editInput"
        v-model="editText"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        placeholder="?"
        :aria-label="
          $t('records.measureEdit.canvas.editMeasure', { label: targetLabel(editing, t) })
        "
        :aria-invalid="editInvalid"
        class="panzoom-exclude absolute z-10 h-8 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 bg-white px-2 text-center text-base font-semibold tabular-nums shadow-md outline-none select-text"
        :class="editInvalid ? 'border-destructive text-destructive' : 'border-primary text-black'"
        :style="{
          left: `${editorSpot.left}px`,
          top: `${editorSpot.top}px`,
          width: `${editorSpot.width}px`,
        }"
        data-testid="measure-inline-input"
        @keydown="onEditKeydown"
        @blur="onEditBlur"
      />
    </div>

    <p
      v-if="boxes.length === 0"
      class="text-muted-foreground pointer-events-none absolute inset-0 grid place-items-center text-sm"
    >
      {{ $t('records.measureEdit.canvas.empty') }}
    </p>

    <div
      class="panzoom-exclude bg-card absolute right-3 bottom-3 flex flex-col gap-1 rounded-lg border p-1 shadow-sm"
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

    <div class="panzoom-exclude absolute bottom-3 left-3 flex items-end gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        class="bg-card"
        :aria-label="$t('records.measureEdit.canvas.shortcuts.open')"
        :title="$t('records.measureEdit.canvas.shortcuts.open')"
        :aria-expanded="helpOpen"
        @click="helpOpen = !helpOpen"
      >
        <CircleHelp />
      </Button>
      <div
        v-if="helpOpen"
        class="bg-card text-foreground w-80 rounded-lg border p-3 text-sm shadow-md"
        role="dialog"
        :aria-label="$t('records.measureEdit.canvas.shortcuts.title')"
        data-testid="shortcut-help"
        @keydown.esc.stop="helpOpen = false"
      >
        <div class="mb-2 flex items-center justify-between">
          <p class="font-bold">{{ $t('records.measureEdit.canvas.shortcuts.title') }}</p>
          <Button
            variant="ghost"
            size="icon-sm"
            :aria-label="$t('records.measureEdit.canvas.shortcuts.close')"
            @click="helpOpen = false"
          >
            <X />
          </Button>
        </div>
        <ul class="space-y-1">
          <li v-for="key in SHORTCUT_KEYS" :key="key">
            {{ $t(`records.measureEdit.canvas.shortcuts.items.${key}`) }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
