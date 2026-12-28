<script setup lang="ts">
import { CircleHelp, Plus, X } from 'lucide-vue-next'
import type { ShopSettings } from '@shared/domain/catalog'
import { formatMeasurement } from '@shared/domain/measurement'
import {
  measureTabOrder,
  sameMeasureTarget,
  type MeasureTarget,
} from '@shared/domain/measureTabOrder'
import type { CanvasPosition, Measurement, Room } from '@shared/domain/types'
import { windowScreenSvg, type ScreenMeasureTarget } from '@shared/drawing/windowScreenSvg'
import { SELECTION_INSET_RATIO } from '@shared/drawing/windowBox'
import {
  computeGridLinePositions,
  GRID_LINE_WIDTH,
  GRID_MAJOR_INTERVAL,
  GRID_MINOR_INTERVAL,
} from '@shared/drawing/canvasGridGeometry'
import { sortLayerIdsByHitPriority } from '@shared/drawing/productLayerGeometry'
import { roomCanvasLayout } from '@shared/drawing/roomCanvasLayout'
import { REFERENCE_WINDOW_BOX_DP } from '@shared/drawing/windowBox'
import { parseMeasureInput } from '@shared/lib/measureInput'
import { useCanvasPanZoom } from '@/composables/useCanvasPanZoom'

/**
 * Oda tuvali (Web D5b + D5c): seçili odanın BÜTÜN pencereleri tablet tuvalindeki yerleşimle (`roomCanvasLayout`) tek
 * sahnede, `@panzoom/panzoom` ile kaydırılır ve yakınlaştırılır. Çizim `windowScreenSvg` (tablet `WindowFrame`inin SVG karşılığı). Ölçü baloncukları (genişlik, yükseklik) SVG'deki kimlik özniteliklerinden bulunur;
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
  addWindow: []
  selectWindow: [windowId: string]
  selectTarget: [target: MeasureTarget]
  commitWidth: [windowId: string, segmentId: string, value: number | null]
  commitHeight: [windowId: string, side: 'left' | 'right', value: number | null]
  /** Pencere gövdesinde ürün katmanına tıklandı: tıklanan noktadaki katmanlar (üstten alta) ve ekran konumu (D7c). */
  productClick: [click: { windowId: string; layerIds: string[]; x: number; y: number }]
  /** Seçili pencere sürüklenip bırakıldı: yeni `canvasPosition` (tek adım, D7c). */
  moveWindow: [windowId: string, position: CanvasPosition]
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
const { spaceDown, zoomIn, zoomOut, fit, wasDrag, view } = useCanvasPanZoom(viewport, scene)
const { t } = useI18n()
const { isTouch } = useTouchScreen()
const { width: viewWidth, height: viewHeight } = useElementSize(viewport)

/** Izgara renkleri: tablet `SKIA_COLORS.gridMinor/gridMajor` ile BİREBİR. */
const GRID_MINOR_COLOR = '#EDF2F2'
const GRID_MAJOR_COLOR = '#E3EAEA'
/** Ekranda bu aralıktan sık çizgi çizilmez (çok uzaklaştırılmış tuvalde yüzlerce çizgi yığılmasın). */
const MIN_GRID_SPACING_PX = 6
function gridLines(interval: number): { xs: number[]; ys: number[] } {
  if (interval * view.value.scale < MIN_GRID_SPACING_PX) return { xs: [], ys: [] }
  return {
    xs: computeGridLinePositions(viewWidth.value, view.value.x, view.value.scale, interval),
    ys: computeGridLinePositions(viewHeight.value, view.value.y, view.value.scale, interval),
  }
}
const gridMinor = computed(() => gridLines(GRID_MINOR_INTERVAL))
const gridMajor = computed(() => gridLines(GRID_MAJOR_INTERVAL))

const layout = computed(() => roomCanvasLayout(props.room?.windows ?? [], REFERENCE_WINDOW_BOX_DP))
/** Bu pencerede seçili ölçü kutusu (tabletteki seçili halka); başka pencerenin seçimi yok sayılır. */
function selectedFor(windowId: string): ScreenMeasureTarget | null {
  const target = props.selectedTarget
  if (target === null || target.windowId !== windowId) return null
  return target.kind === 'width'
    ? { kind: 'width', segmentId: target.segmentId }
    : { kind: 'height', side: target.side }
}

/**
 * Seçili pencere çerçevesi (tablet `WindowFrame`): kutudan DIŞARI taşar, pay = oran × taban kutu genişliği
 * (`REFERENCE_WINDOW_BOX_DP`, tablette `boxWidth`); çerçeve iki yükseklik sütununu ve üst satırları da sarar.
 */
function selectionStyle(): Record<string, string> {
  const base = REFERENCE_WINDOW_BOX_DP
  return {
    top: `${-base * SELECTION_INSET_RATIO.top}px`,
    left: `${-base * SELECTION_INSET_RATIO.left}px`,
    right: `${-base * SELECTION_INSET_RATIO.right}px`,
    bottom: `${-base * SELECTION_INSET_RATIO.bottom}px`,
  }
}

/** Kutular sabit zemin koordinatında durur (tablet gibi): bir pencere taşınınca zemin ve ötekiler oynamaz. */
const boxes = computed(() =>
  (props.room?.windows ?? []).map((win, index) => {
    const item = layout.value.items[index]
    return {
      id: win.id,
      left: item.x,
      top: item.y,
      width: item.width,
      height: item.height,
      svg: windowScreenSvg(win, {
        baseBoxDp: REFERENCE_WINDOW_BOX_DP,
        ribbonSpacingCm: props.shop.ribbonSpacingCm,
        selected: selectedFor(win.id),
      }).svg,
    }
  }),
)

function fitAll(): void {
  fit(layout.value.bounds)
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

// Yalnız oda değişince ve boş odaya ilk pencere eklenince sığdırılır (pencere taşımak görünümü oynatmaz); DOM için bir tik beklenir.
watch(
  [() => props.room?.id, () => (props.room?.windows.length ?? 0) > 0],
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
  // Not işareti: pencereyi seçer; parça notuysa o parçayı da seçer (not alanı sağ panelde açık gelir).
  const marker = (event.target as Element).closest<SVGElement>('[data-note-marker]')
  const segmentId = marker?.getAttribute('data-segment-id')
  if (segmentId) {
    emit('selectTarget', { kind: 'width', windowId, segmentId })
    return
  }
  emit('selectWindow', windowId)
  const layerIds = layersAtPoint(event.clientX, event.clientY, windowId)
  if (layerIds.length > 0 && !props.readOnly)
    emit('productClick', { windowId, layerIds, x: event.clientX, y: event.clientY })
}

/** Noktadaki ürün katmanları, üstten alta, yinelemesiz (tablet `layersAtPoint`); yalnız bu pencerenin gövdesinden. */
function layersAtPoint(x: number, y: number, windowId: string): string[] {
  const layers = (props.room?.windows ?? []).find((w) => w.id === windowId)?.productLayers ?? []
  const ids: string[] = []
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest('[data-window-id]')?.getAttribute('data-window-id') !== windowId) continue
    const id = el.closest('[data-layer-id]')?.getAttribute('data-layer-id')
    if (id && !ids.includes(id)) ids.push(id)
  }
  // DOM sırası çizim sırasıdır; dokunma önceliği (rustik, fon, mekanik, tül, güneşlik) ayrı (Teslim AY2).
  return sortLayerIdsByHitPriority(ids, layers)
}

// --- Pencere sürükleme (tablet `useWindowDrag`, G10f): yalnız SEÇİLİ pencere, yalnız düzenlenebilirken ---
/** Tabletin kaydırma/sürükleme eşiği (`PAN_THRESHOLD`, dp ≈ px): altı tıklamadır, üstü sürüklemedir. */
const DRAG_THRESHOLD_PX = 8
/** Ölçü baloncuğunun parmak için her yöne büyüyen payı (ekran px). */
const TOUCH_PAD_PX = 10
interface WindowDrag {
  pointerId: number
  windowId: string
  startX: number
  startY: number
  origin: CanvasPosition
  active: boolean
}
const drag = ref<{ windowId: string; dx: number; dy: number } | null>(null)
let dragState: WindowDrag | null = null
let lastTouch: { x: number; y: number } | null = null

function endDrag(): void {
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragUp)
  window.removeEventListener('pointercancel', onDragCancel)
  window.removeEventListener('keydown', onDragKey, true)
  dragState = null
  drag.value = null
}

function onWindowPointerDown(event: PointerEvent, windowId: string): void {
  if (
    props.readOnly ||
    spaceDown.value ||
    event.button !== 0 ||
    !event.isPrimary ||
    windowId !== props.selectedWindowId
  )
    return
  const win = props.room?.windows.find((w) => w.id === windowId)
  if (!win) return
  // Panzoom bu basışı görmez: kaydırma yerine pencere taşınır.
  event.stopPropagation()
  lastTouch = null
  dragState = {
    pointerId: event.pointerId,
    windowId,
    startX: event.clientX,
    startY: event.clientY,
    origin: win.canvasPosition,
    active: false,
  }
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', onDragUp)
  window.addEventListener('pointercancel', onDragCancel)
  window.addEventListener('keydown', onDragKey, true)
}

function onDragMove(event: PointerEvent): void {
  const state = dragState
  if (state === null || event.pointerId !== state.pointerId) return
  lastTouch = { x: event.clientX, y: event.clientY }
  const dx = event.clientX - state.startX
  const dy = event.clientY - state.startY
  if (!state.active && Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) return
  state.active = true
  // Fare deltası ölçeğe bölünür: pencere imlecin altında kalır. Taslağa yazılmaz, yalnız görüntü kayar.
  const scale = view.value.scale || 1
  drag.value = { windowId: state.windowId, dx: dx / scale, dy: dy / scale }
}

function onDragCancel(event: PointerEvent): void {
  if (event.pointerId === dragState?.pointerId) endDrag()
}

/**
 * Pencere tutuluyken ikinci parmak: taşıma bırakılır, iki parmakla yakınlaştırma başlar. İlk basış Panzoom'dan
 * saklanmıştı; parmağın bulunduğu yerden ona yeniden bildirilir.
 */
function onCanvasPointerDown(event: PointerEvent): void {
  const state = dragState
  if (state === null || event.pointerId === state.pointerId) return
  const at = lastTouch ?? { x: state.startX, y: state.startY }
  endDrag()
  scene.value?.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      pointerId: state.pointerId,
      pointerType: event.pointerType,
      clientX: at.x,
      clientY: at.y,
    }),
  )
}

function onDragUp(event: PointerEvent): void {
  if (event.pointerId !== dragState?.pointerId) return
  const state = dragState
  const moved = drag.value
  endDrag()
  if (state === null || moved === null || !state.active) return
  emit('moveWindow', state.windowId, {
    x: state.origin.x + moved.dx / REFERENCE_WINDOW_BOX_DP,
    y: state.origin.y + moved.dy / REFERENCE_WINDOW_BOX_DP,
  })
}

/** Esc sürüklemeyi yazmadan iptal eder. */
function onDragKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  endDrag()
}
onBeforeUnmount(endDrag)

function onHotspotClick(event: MouseEvent, target: MeasureTarget): void {
  event.stopPropagation()
  if (wasDrag(event)) return
  // Parmakta çift tıklama yok: ölçüye dokununca kutusu açılır (tablet uygulaması gibi).
  if (isTouch.value && !props.readOnly) {
    void startEdit(target)
    return
  }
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

/** Parmakta kutu, çizim küçükken de okunur boyda kalır (küçük yazı iPad'de sayfayı yakınlaştırırdı). */
const editorScale = computed(() => (isTouch.value ? Math.max(1, 1 / view.value.scale) : 1))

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
const MOUSE_KEYS = [
  'pan',
  'zoom',
  'scroll',
  'select',
  'edit',
  'commit',
  'next',
  'cancel',
  'undo',
  'redo',
] as const
const TOUCH_KEYS = ['touchPan', 'touchZoom', 'touchEdit', 'touchMove'] as const
const helpKeys = computed(() => (isTouch.value ? TOUCH_KEYS : MOUSE_KEYS))
const helpTitle = computed(() =>
  t(`records.measureEdit.canvas.shortcuts.${isTouch.value ? 'touchTitle' : 'title'}`),
)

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
</script>

<template>
  <div
    ref="viewport"
    role="application"
    tabindex="0"
    :aria-label="$t('records.measureEdit.canvas.label')"
    class="canvas-light bg-paper relative size-full touch-none overflow-hidden outline-none select-none"
    :class="spaceDown ? 'cursor-grab' : ''"
    data-testid="measure-canvas"
    @pointerdown.capture="onCanvasPointerDown"
    @keydown="onViewportKeydown"
  >
    <!-- Kareli zemin (tablet `CanvasGrid`): ince 20, kalın 100 aralık; kaydırma ve yakınlaştırmayla birlikte hareket eder. -->
    <svg
      class="pointer-events-none absolute inset-0 size-full"
      aria-hidden="true"
      data-testid="canvas-grid"
    >
      <template v-for="(set, tone) in { minor: gridMinor, major: gridMajor }" :key="tone">
        <line
          v-for="x in set.xs"
          :key="`${tone}x${x}`"
          :x1="x"
          y1="0"
          :x2="x"
          :y2="viewHeight"
          :stroke="tone === 'minor' ? GRID_MINOR_COLOR : GRID_MAJOR_COLOR"
          :stroke-width="GRID_LINE_WIDTH"
        />
        <line
          v-for="y in set.ys"
          :key="`${tone}y${y}`"
          x1="0"
          :y1="y"
          :x2="viewWidth"
          :y2="y"
          :stroke="tone === 'minor' ? GRID_MINOR_COLOR : GRID_MAJOR_COLOR"
          :stroke-width="GRID_LINE_WIDTH"
        />
      </template>
    </svg>

    <div
      ref="scene"
      class="absolute top-0 left-0"
      :style="{ width: `${layout.bounds.width}px`, height: `${layout.bounds.height}px` }"
    >
      <div
        v-for="box in boxes"
        :key="box.id"
        class="absolute rounded-lg"
        :style="{
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          transform:
            drag?.windowId === box.id ? `translate(${drag.dx}px, ${drag.dy}px)` : undefined,
        }"
        :class="
          box.id === selectedWindowId && !readOnly
            ? drag?.windowId === box.id
              ? 'z-20 cursor-grabbing'
              : 'cursor-grab'
            : ''
        "
        :data-window-id="box.id"
        @pointerdown="onWindowPointerDown($event, box.id)"
        @click="onWindowClick($event, box.id)"
      >
        <div
          v-if="box.id === selectedWindowId"
          class="border-primary pointer-events-none absolute rounded-lg border-2 bg-[rgb(22_48_78/0.05)]"
          :style="selectionStyle()"
          data-testid="window-selection"
        />
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="relative size-full [&>svg]:size-full" v-html="box.svg" />
      </div>

      <button
        v-for="spot in drag === null ? hotspots : []"
        :key="
          spot.target.windowId +
          (spot.target.kind === 'width' ? spot.target.segmentId : spot.target.side)
        "
        type="button"
        tabindex="-1"
        class="hover:border-primary/40 absolute cursor-pointer rounded-md border-2 border-transparent after:absolute after:-inset-(--touch-pad) pointer-coarse:after:content-['']"
        :class="
          sameMeasureTarget(spot.target, selectedTarget) ? 'border-primary! bg-primary/10' : ''
        "
        :style="{
          left: `${spot.left}px`,
          top: `${spot.top}px`,
          width: `${spot.width}px`,
          height: `${spot.height}px`,
          '--touch-pad': `${TOUCH_PAD_PX / view.scale}px`,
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
          scale: editorScale,
        }"
        data-testid="measure-inline-input"
        @keydown="onEditKeydown"
        @blur="onEditBlur"
      />
    </div>

    <div
      v-if="boxes.length === 0"
      class="panzoom-exclude absolute inset-0 flex flex-col items-center justify-center gap-3"
      data-testid="canvas-empty"
    >
      <p class="text-muted-foreground text-[15px] font-medium">
        {{ $t('records.measureEdit.canvas.emptyRoom') }}
      </p>
      <Button
        v-if="!readOnly"
        variant="outline"
        class="border-add-border bg-add-bg text-primary-hover hover:bg-accent h-[54px] gap-2 rounded-xl border-2 border-dashed px-8 text-[17px] font-bold"
        @click="emit('addWindow')"
      >
        <Plus class="size-5" />{{ $t('records.measureEdit.structure.addWindow') }}
      </Button>
    </div>

    <!-- Yakınlaştırma düğmeleri (tablet `ZoomControls`): dikey + / − / SIĞDIR, 52 px hücre. -->
    <div
      class="panzoom-exclude border-line-strong absolute right-5 bottom-5 flex flex-col overflow-hidden rounded-xl border bg-white text-[#3a4c4d]"
    >
      <button
        type="button"
        class="border-line-soft hover:bg-accent grid size-[52px] place-items-center border-b text-[26px] font-semibold outline-none focus-visible:ring-2"
        :aria-label="$t('records.measureEdit.canvas.zoomIn')"
        @click="zoomIn"
      >
        +
      </button>
      <button
        type="button"
        class="border-line-soft hover:bg-accent grid size-[52px] place-items-center border-b text-[26px] font-semibold outline-none focus-visible:ring-2"
        :aria-label="$t('records.measureEdit.canvas.zoomOut')"
        @click="zoomOut"
      >
        −
      </button>
      <button
        type="button"
        class="hover:bg-accent grid size-[52px] place-items-center text-xs font-bold tracking-[0.03em] outline-none focus-visible:ring-2"
        :aria-label="$t('records.measureEdit.canvas.fit')"
        @click="fitAll"
      >
        {{ $t('records.measureEdit.canvas.fit').toLocaleUpperCase('tr') }}
      </button>
    </div>

    <div class="panzoom-exclude absolute bottom-5 left-5 flex items-end gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        class="bg-card"
        :aria-label="helpTitle"
        :data-tip="helpTitle"
        :aria-expanded="helpOpen"
        @click="helpOpen = !helpOpen"
      >
        <CircleHelp />
      </Button>
      <div
        v-if="helpOpen"
        class="bg-card text-foreground w-80 rounded-lg border p-3 text-sm shadow-md"
        role="dialog"
        :aria-label="helpTitle"
        data-testid="shortcut-help"
        @keydown.esc.stop="helpOpen = false"
      >
        <div class="mb-2 flex items-center justify-between">
          <p class="font-bold">{{ helpTitle }}</p>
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
          <li v-for="key in helpKeys" :key="key">
            {{ $t(`records.measureEdit.canvas.shortcuts.items.${key}`) }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
