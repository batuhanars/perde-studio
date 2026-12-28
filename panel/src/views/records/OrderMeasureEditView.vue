<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'
import { missingSummaryText, roomMissing } from '@shared/domain/missing'
import {
  cancelledLabel,
  formatOrderNumber,
  lockedLabel,
  measurementSubtitle,
} from '@shared/domain/order'
import { setNoteInRooms, type LayerEditCatalog } from '@shared/domain/layerEdits'
import type { QuantityCatalog } from '@shared/domain/quantity'
import { moveWindowInRooms, withUpdatedRooms } from '@shared/domain/roomTree'
import {
  addRoomToRooms,
  addSegmentInRooms,
  addWindowToRoom,
  markMeasuring,
  moveSegmentInRooms,
  removeRoomFromRooms,
  removeSegmentInRooms,
  removeWindowFromRooms,
  renameRoomInRooms,
  roomHasContent,
  segmentHasContent,
  windowHasContent,
} from '@shared/domain/structureEdits'
import { REFERENCE_WINDOW_BOX_DP } from '@shared/drawing/windowBox'
import type { MeasureTarget } from '@shared/domain/measureTabOrder'
import type { Room, SegmentKind } from '@shared/domain/types'
import {
  setSegmentKindInRooms,
  setSegmentWidthInRooms,
  setWindowHeightInRooms,
} from '@shared/domain/windowEdits'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import { useMeasureEditor } from '@/composables/useMeasureEditor'
import MeasureCanvasHeader from './measure/MeasureCanvasHeader.vue'
import MeasurePanelHandle from './measure/MeasurePanelHandle.vue'
import MeasureRoomCanvas from './measure/MeasureRoomCanvas.vue'
import MeasureRoomList from './measure/MeasureRoomList.vue'
import MeasureNote from './measure/MeasureNote.vue'
import MeasureProducts from './measure/MeasureProducts.vue'
import MeasureProductQuickMenu from './measure/MeasureProductQuickMenu.vue'
import MeasureTopBar from './measure/MeasureTopBar.vue'
import MeasureWindowForm from './measure/MeasureWindowForm.vue'

/**
 * Ölçü (Web D4a, `/orders/:id/measure`; iş sayfasındaki "Ölçü" düğmesi açar): tablet ölçü ekranının aynı düzeni (D6): üst şerit, sol oda listesi,
 * orta tuval, sağ özellikler; sol ve sağ panel daraltılabilir.
 * **Tablet modeli (Web D7e):** Kaydet yok, her değişiklik kendiliğinden yazılır; geri al / ileri al oda başınadır, geri alınan
 * değişiklik de yazılır; oda listesi işleri (ekle, sil, ad) geri al'a girmez. Tutuş girişte alınır, etkinlik sürdükçe tazelenir;
 * iş başkasına geçerse salt okunur olur. Tamamlanmış, iptal ve başkasının düzenlediği iş de açılır: görülür, değiştirilemez.
 */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const authStore = useAuthStore()

const orderId = computed(() => String(route.params.id))
const editor = useMeasureEditor(() => orderId.value)
const state = computed(() => editor.companyData.data.value)
const order = computed(() => editor.draft.value)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)

/** Seçili oda; seçim yoksa (ya da silindiyse) ilk oda. Odaya geçilince ilk pencere seçili gelir (D6). */
const selectedRoomId = ref<string | null>(null)
const selectedWindowId = ref<string | null>(null)
/** Tuvalde/formda seçili ölçü (parça genişliği ya da yükseklik); form ve tuval aynı seçimi paylaşır (D5c). */
const selectedTarget = ref<MeasureTarget | null>(null)
const selectedSegmentId = computed(() =>
  selectedTarget.value?.kind === 'width' &&
  selectedTarget.value.windowId === selectedWindow.value?.id
    ? selectedTarget.value.segmentId
    : null,
)
const selectedHeight = computed(() =>
  selectedTarget.value?.kind === 'height' &&
  selectedTarget.value.windowId === selectedWindow.value?.id
    ? selectedTarget.value.side
    : null,
)

const rooms = computed(() => order.value?.rooms ?? [])
const selectedRoom = computed(
  () => rooms.value.find((room) => room.id === selectedRoomId.value) ?? rooms.value[0] ?? null,
)
const selectedWindow = computed(
  () =>
    selectedRoom.value?.windows.find((w) => w.id === selectedWindowId.value) ??
    selectedRoom.value?.windows[0] ??
    null,
)
const selectedWindowNumber = computed(
  () => (selectedRoom.value?.windows.findIndex((w) => w.id === selectedWindow.value?.id) ?? 0) + 1,
)
watch(selectedWindow, (win) => {
  if (selectedTarget.value !== null && selectedTarget.value.windowId !== win?.id)
    selectedTarget.value = null
})

editor.bindSelection({
  selectedWindowId: () => selectedWindow.value?.id ?? null,
  restore: (roomId, windowId) => {
    selectedRoomId.value = roomId
    selectedWindowId.value = windowId
    selectedTarget.value = null
  },
})

const { isTouch } = useTouchScreen()
const NARROW_TABLET_PX = 900
// Paneller (tablet `PanelHandle`): oda kalmayınca ikisi de açılır.
// Dik tutulan tablette tuvale yer kalsın diye oda listesi kapalı başlar.
const roomListOpen = ref(!(isTouch.value && window.innerWidth < NARROW_TABLET_PX))
const propertiesOpen = ref(true)
watch(
  () => rooms.value.length,
  (count, before) => {
    if (before > 0 && count === 0) {
      roomListOpen.value = true
      propertiesOpen.value = true
    }
  },
)
/** Tablet `LAYOUT`: oda listesi %17,6 (200-280), özellik paneli %23,4 (260-360); kapanınca 0. */
const roomListWidth = computed(() => (roomListOpen.value ? 'clamp(200px, 17.6%, 280px)' : '0px'))
const propertiesWidth = computed(() =>
  propertiesOpen.value ? 'clamp(260px, 23.4%, 360px)' : '0px',
)
const handleEdge = (open: boolean, width: string) => (open ? `calc(${width} - 18px)` : '0px')

const missingText = computed(() =>
  selectedRoom.value === null ? null : missingSummaryText(roomMissing(selectedRoom.value)),
)
const subtitle = computed(() =>
  measurementSubtitle(order.value ?? null, selectedRoom.value?.name ?? null),
)

const quantityCatalog = computed<QuantityCatalog | null>(() =>
  state.value === undefined
    ? null
    : { pleatTypes: state.value.pleatTypes, settings: state.value.settings },
)

const layerCatalog = computed<LayerEditCatalog | null>(() =>
  state.value === undefined
    ? null
    : {
        fabrics: state.value.fabrics,
        pleatTypes: state.value.pleatTypes,
        productVariants: state.value.productVariants,
        settings: state.value.settings,
      },
)

/** Ürün bölümü ve sayfaları rooms üzerinde çalışır; windowId'yi onlar verir. */
function editRooms(updater: (rooms: Room[]) => Room[]): void {
  editor.edit((o) => withUpdatedRooms(o, updater))
}
/** Tuvalde ürüne tıklayınca açılan hızlı menü (D7c). */
const quickMenu = ref<{ windowId: string; layerIds: string[]; x: number; y: number } | null>(null)
const productsRef = ref<InstanceType<typeof MeasureProducts> | null>(null)
const quickWindow = computed(
  () => selectedRoom.value?.windows.find((w) => w.id === quickMenu.value?.windowId) ?? null,
)
function openQuickMenu(click: {
  windowId: string
  layerIds: string[]
  x: number
  y: number
}): void {
  quickMenu.value = click
}
function quickOpen(kind: 'pricing' | 'options', layerId: string): void {
  quickMenu.value = null
  if (kind === 'pricing') productsRef.value?.openPricing(layerId)
  else productsRef.value?.openOptions(layerId)
}
/** Pencere sürüklemesi bırakılınca tek düzenleme = tek geri al adımı. */
function moveWindow(windowId: string, position: { x: number; y: number }): void {
  editRooms((rooms) => moveWindowInRooms(rooms, windowId, position))
}
watch(selectedWindow, () => (quickMenu.value = null))
function setWindowNote(text: string): void {
  const win = selectedWindow.value
  if (!win) return
  editRooms((rooms) => setNoteInRooms(rooms, win.id, { kind: 'window' }, text))
}

function selectRoom(roomId: string): void {
  selectedRoomId.value = roomId
  selectedWindowId.value = null
  selectedTarget.value = null
}

function selectWindow(id: string): void {
  const room = rooms.value.find((r) => r.windows.some((w) => w.id === id))
  if (room) selectedRoomId.value = room.id
  selectedWindowId.value = id
  selectedTarget.value = null
}

function selectTarget(target: MeasureTarget): void {
  selectWindow(target.windowId)
  selectedTarget.value = target
}
function selectSegment(segmentId: string): void {
  const win = selectedWindow.value
  if (win) selectTarget({ windowId: win.id, kind: 'width', segmentId })
}
function selectHeight(side: 'left' | 'right'): void {
  const win = selectedWindow.value
  if (win) selectTarget({ windowId: win.id, kind: 'height', side })
}

function setWidthIn(windowId: string, segmentId: string, value: number | null): void {
  const catalog = quantityCatalog.value
  if (!catalog) return
  editor.edit((o) =>
    withUpdatedRooms(o, (rooms) =>
      setSegmentWidthInRooms(rooms, windowId, segmentId, value, catalog),
    ),
  )
}
function setHeightIn(windowId: string, side: 'left' | 'right', value: number | null): void {
  editor.edit((o) =>
    withUpdatedRooms(o, (rooms) => setWindowHeightInRooms(rooms, windowId, side, value)),
  )
}
function setWidth(segmentId: string, value: number | null): void {
  const win = selectedWindow.value
  if (win) setWidthIn(win.id, segmentId, value)
}
function setKind(segmentId: string, kind: SegmentKind): void {
  const win = selectedWindow.value
  if (!win) return
  editor.edit((o) =>
    withUpdatedRooms(o, (rooms) => setSegmentKindInRooms(rooms, win.id, segmentId, kind)),
  )
}
function setHeight(side: 'left' | 'right', value: number | null): void {
  const win = selectedWindow.value
  if (win) setHeightIn(win.id, side, value)
}

// --- Yapı (Web D4b): kurallar `shared/domain/structureEdits.ts`te; burada seçim ve onaylar. ---

/** Oda Ekle: kendiliğinden yazılır, geri al'a girmez. Kimlik bir kez üretilir (iki uygulamada aynı). */
function addRoom(): void {
  if (!order.value) return
  const added = addRoomToRooms(order.value.rooms)
  const newRoom = added.rooms.find((room) => room.id === added.roomId)
  if (!newRoom) return
  editor.edit(
    (o) =>
      markMeasuring(
        withUpdatedRooms(o, (list) =>
          list.some((room) => room.id === newRoom.id)
            ? list
            : [...list, { ...newRoom, sortIndex: list.length }],
        ),
      ),
    { recordHistory: false },
  )
  selectRoom(added.roomId)
}

function renameRoom(roomId: string, name: string): void {
  editor.edit((o) => withUpdatedRooms(o, (list) => renameRoomInRooms(list, roomId, name)), {
    recordHistory: false,
  })
  const renamed = rooms.value.find((room) => room.id === roomId)?.name
  if (renamed !== undefined) editor.carryRoomChange(roomId, (room) => ({ ...room, name: renamed }))
}

async function removeRoom(roomId: string): Promise<void> {
  const room = order.value?.rooms.find((r) => r.id === roomId)
  if (!room) return
  if (roomHasContent(room)) {
    const ok = await confirm({
      title: t('records.measureEdit.structure.deleteRoomTitle'),
      description: t('records.measureEdit.structure.deleteRoomDescription', { name: room.name }),
      confirmLabel: t('records.measureEdit.structure.deleteRoomConfirm'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
      contentClass: 'canvas-light',
    })
    if (!ok) return
  }
  const wasSelected = selectedRoom.value?.id === roomId
  editor.edit((o) => withUpdatedRooms(o, (list) => removeRoomFromRooms(list, roomId)), {
    recordHistory: false,
  })
  editor.forgetRoom(roomId)
  if (wasSelected) {
    selectedRoomId.value = null
    selectedWindowId.value = null
    selectedTarget.value = null
  }
}

function addWindow(): void {
  const roomId = selectedRoom.value?.id
  if (roomId === undefined) return
  let windowId: string | null = null
  editRooms((rooms) => {
    const added = addWindowToRoom(rooms, roomId, REFERENCE_WINDOW_BOX_DP)
    windowId = added.windowId
    return added.rooms
  })
  if (windowId !== null) selectWindow(windowId)
}

async function removeWindow(): Promise<void> {
  const win = selectedWindow.value
  const room = selectedRoom.value
  if (!win || !room) return
  if (windowHasContent(win)) {
    const ok = await confirm({
      title: t('records.measureEdit.structure.deleteWindow'),
      description: t('records.measureEdit.structure.deleteWindowDescription'),
      confirmLabel: t('records.measureEdit.structure.deleteWindowConfirm'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
      contentClass: 'canvas-light',
    })
    if (!ok) return
  }
  // Geçmiş kaydı silinen pencerenin seçili olduğu anı taşısın (geri al o pencereyi seçer): önce düzenle, sonra seçimi kaydır.
  const nextId = room.windows.find((w) => w.id !== win.id)?.id ?? null
  editRooms((rooms) => removeWindowFromRooms(rooms, win.id))
  // Seçim aynı odanın başka penceresine, yoksa boşa düşer.
  selectedWindowId.value = nextId
  selectedTarget.value = null
}

function addSegment(kind: SegmentKind): void {
  const win = selectedWindow.value
  const catalog = quantityCatalog.value
  if (!win || !catalog) return
  editRooms((rooms) => addSegmentInRooms(rooms, win.id, kind, catalog))
}

async function removeSegment(segmentId: string): Promise<void> {
  const win = selectedWindow.value
  const catalog = quantityCatalog.value
  if (!win || !catalog) return
  if (segmentHasContent(win, segmentId)) {
    const ok = await confirm({
      title: t('records.measureEdit.structure.deleteSegmentTitle'),
      description: t('records.measureEdit.structure.deleteSegmentDescription'),
      confirmLabel: t('records.measureEdit.structure.deleteSegmentConfirm'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
      contentClass: 'canvas-light',
    })
    if (!ok) return
  }
  if (selectedSegmentId.value === segmentId) selectedTarget.value = null
  editRooms((rooms) => removeSegmentInRooms(rooms, win.id, segmentId, catalog))
}

function moveSegment(segmentId: string, direction: 'up' | 'down'): void {
  const win = selectedWindow.value
  if (!win) return
  editRooms((rooms) => moveSegmentInRooms(rooms, win.id, segmentId, direction))
}

function setSegmentNote(segmentId: string, text: string): void {
  const win = selectedWindow.value
  if (!win) return
  editRooms((rooms) => setNoteInRooms(rooms, win.id, { kind: 'segment', segmentId }, text))
}

const statusText = computed(() => {
  switch (editor.status.value) {
    case 'saving':
      return t('records.measureEdit.status.saving')
    case 'saved':
      return t('records.measureEdit.status.saved')
    case 'failed':
      return t('records.measureEdit.status.failed')
    default:
      return ''
  }
})
const saveErrorText = computed(() =>
  editor.saveError.value ? writeErrorText(editor.saveError.value) : null,
)
const startErrorText = computed(() =>
  editor.startError.value ? writeErrorText(editor.startError.value) : null,
)

/** Değiştirilemeyen işin nedeni (tamamlanmış, iptal, başkası düzenliyor, salt okunur hesap); düzenlenebilen işte `null`. */
const viewOnlyText = computed(() => {
  if (!order.value) return null
  if (editor.phase.value === 'locked') {
    const cancelled = cancelledLabel(order.value)
    return cancelled
      ? `${cancelled} · ${t('records.measureEdit.viewOnly.plain')}`
      : `${lockedLabel(order.value)} · ${t('records.measureEdit.viewOnly.locked')}`
  }
  if (editor.phase.value !== 'blocked') return null
  if (startErrorText.value) return startErrorText.value
  if (authStore.usage?.status === 'read_only') return t('records.measureEdit.viewOnly.plain')
  return editor.blockedBy.value
    ? t('records.measureEdit.viewOnly.held', { name: editor.blockedBy.value })
    : t('records.writeErrors.edit_held_unknown')
})

function backToOrder(): void {
  void router.push({ name: 'order', params: { id: orderId.value } })
}

function undo(): void {
  editor.undo(selectedRoom.value?.id ?? null)
}
function redo(): void {
  editor.redo(selectedRoom.value?.id ?? null)
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

// Kısayollar (D5, D7e): geri al / ileri al yazı kutusu dışında; Ctrl+S tarayıcıya bırakılır (Kaydet yok).
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return
  const key = event.key.toLowerCase()
  if (isTypingTarget(event.target)) return
  if (key === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
  } else if (key === 'y') {
    event.preventDefault()
    redo()
  }
})

// Çıkış (geri oku, Düzenlemeyi Bitir, sol menü, tarayıcı geri): önce bekleyen yazmalar yazılır; yazılamıyorsa onay, sonra tutuş bırakılır.
onBeforeRouteLeave(async () => {
  // Çıkış Yap sonrası oturum yok: yazılacak bir şey kalmadı.
  if (!authStore.isAuthenticated) return true
  if (editor.phase.value === 'editing' || editor.dirty.value) {
    const saved = await editor.flush()
    if (!saved || editor.dirty.value) {
      const leave = await confirm({
        title: t('records.measureEdit.leave.title'),
        description: t('records.measureEdit.leave.description'),
        confirmLabel: t('records.measureEdit.leave.confirm'),
        cancelLabel: t('records.measureEdit.leave.cancel'),
        variant: 'destructive',
        contentClass: 'canvas-light',
      })
      if (!leave) return false
    }
  }
  await editor.finish()
  return true
})

watchEffect(() => {
  if (!order.value) {
    crumbOverride.value = null
    crumbTrail.value = []
    return
  }
  crumbOverride.value = formatOrderNumber(order.value.number)
  crumbTrail.value = [
    { label: t('nav.customers'), to: { name: 'customers' } },
    ...(customer.value
      ? [
          {
            label: customer.value.name,
            to: { name: 'customer', params: { id: customer.value.id } },
          },
        ]
      : []),
    {
      label: formatOrderNumber(order.value.number),
      to: { name: 'order', params: { id: order.value.id } },
    },
  ]
})
onBeforeUnmount(() => {
  crumbOverride.value = null
  crumbTrail.value = []
})
</script>

<template>
  <div
    class="canvas-light bg-background text-foreground flex h-dvh min-h-0 flex-col"
    @focusin.capture="editor.markActive()"
    @pointerdown.capture="editor.markActive()"
  >
    <QueryState
      skeleton="measure"
      :pending="editor.companyData.isPending.value"
      :failed="editor.companyData.isError.value"
      error-text=""
      @retry="editor.companyData.refetch()"
    >
      <p v-if="editor.phase.value === 'notfound'" class="text-muted-foreground p-6 text-sm">
        {{ $t('records.order.notFound') }}
      </p>

      <LoadingSkeleton v-else-if="editor.phase.value === 'starting' || !order" variant="measure" />

      <template v-else>
        <MeasureTopBar
          :customer-name="customer?.name ?? '—'"
          :subtitle="subtitle"
          :missing-text="missingText"
          :status-text="statusText"
          :status-failed="editor.status.value === 'failed'"
          :retry-visible="editor.status.value === 'failed'"
          :retry-disabled="editor.readOnly.value"
          :finish-label="
            viewOnlyText ? $t('records.measureEdit.back') : $t('records.measureEdit.finish')
          "
          @back="backToOrder"
          @finish="backToOrder"
          @retry="editor.retry()"
        />

        <p
          v-if="viewOnlyText"
          class="bg-muted text-muted-foreground border-b px-5 py-2 text-sm font-semibold"
          role="status"
          data-testid="view-only"
        >
          {{ viewOnlyText }}
        </p>

        <div v-if="saveErrorText || editor.lostText.value" class="space-y-2 px-4 pt-2">
          <AlertMessage v-if="saveErrorText" variant="error">{{ saveErrorText }}</AlertMessage>
          <div
            v-if="editor.lostText.value"
            class="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm"
            role="alert"
          >
            <p class="text-foreground font-semibold">{{ editor.lostText.value }}</p>
            <Button size="sm" :disabled="editor.resuming.value" @click="editor.resume()">
              {{ $t('records.measureEdit.resume') }}
            </Button>
          </div>
        </div>

        <!-- Oda yoksa tuval ortasında "Oda Ekle" (tablet `EmptyCanvasState`); panel ve tutamaklar yok. -->
        <div
          v-if="rooms.length === 0"
          class="canvas-light bg-paper flex min-h-0 flex-1 flex-col items-center justify-center gap-3"
          data-testid="no-rooms"
        >
          <p class="text-muted-foreground text-[15px] font-medium">
            {{ $t('records.measureEdit.canvas.emptyRooms') }}
          </p>
          <Button
            v-if="!editor.readOnly.value"
            variant="outline"
            class="border-add-border bg-add-bg text-primary-hover hover:bg-accent h-[54px] w-[clamp(200px,17.6vw,280px)] gap-2 rounded-xl border-2 border-dashed text-[17px] font-bold"
            data-testid="add-room"
            @click="addRoom"
          >
            <Plus />{{ $t('records.measureEdit.structure.addRoom') }}
          </Button>
        </div>

        <!-- Üç sütun: oda listesi · tuval · özellikler; sol ve sağ panel tutamakla daralır (tabletle aynı oranlar). -->
        <div
          v-else
          class="relative grid min-h-0 flex-1 grid-cols-[var(--room-w)_minmax(0,1fr)_var(--props-w)] overflow-hidden"
          :style="{ '--room-w': roomListWidth, '--props-w': propertiesWidth }"
        >
          <div class="min-h-0 overflow-hidden border-r">
            <MeasureRoomList
              :rooms="rooms"
              :selected-room-id="selectedRoom?.id ?? null"
              :read-only="editor.readOnly.value"
              @select="selectRoom"
              @add-room="addRoom"
              @rename-room="renameRoom"
              @remove-room="removeRoom"
            />
          </div>

          <div class="flex min-h-0 min-w-0 flex-col">
            <MeasureCanvasHeader
              :room-list-open="roomListOpen"
              :properties-open="propertiesOpen"
              :read-only="editor.readOnly.value"
              :can-add-window="selectedRoom !== null"
              :can-undo="editor.canUndo(selectedRoom?.id ?? null)"
              :can-redo="editor.canRedo(selectedRoom?.id ?? null)"
              @add-window="addWindow"
              @undo="undo"
              @redo="redo"
            />
            <div class="min-h-0 flex-1">
              <MeasureRoomCanvas
                v-if="state"
                :room="selectedRoom"
                :shop="state.settings"
                :selected-window-id="selectedWindow?.id ?? null"
                :selected-target="selectedTarget"
                :read-only="editor.readOnly.value"
                @add-window="addWindow"
                @select-window="selectWindow"
                @product-click="openQuickMenu"
                @move-window="moveWindow"
                @select-target="selectTarget"
                @commit-width="setWidthIn"
                @commit-height="setHeightIn"
              />
            </div>
          </div>

          <aside
            class="touch-area bg-background min-h-0 min-w-0 space-y-6 overflow-x-hidden overflow-y-auto border-l"
            :class="propertiesOpen ? 'p-4' : 'invisible'"
          >
            <template v-if="selectedWindow">
              <div class="flex min-h-14 items-center justify-between gap-2 border-b pb-3">
                <h2 class="text-foreground text-xl font-bold">
                  {{ $t('records.order.measure.window', { n: selectedWindowNumber }) }}
                </h2>
                <button
                  v-if="!editor.readOnly.value"
                  type="button"
                  class="border-danger-border bg-danger-bg text-danger-fg hover:bg-danger-border/60 focus-visible:ring-ring grid size-11 place-items-center rounded-xl border outline-none focus-visible:ring-3"
                  :aria-label="$t('records.measureEdit.structure.deleteWindow')"
                  :data-tip="$t('records.measureEdit.structure.deleteWindow')"
                  data-testid="delete-window"
                  @click="removeWindow"
                >
                  <Trash2 class="size-5" />
                </button>
              </div>
              <MeasureWindowForm
                :window="selectedWindow"
                :read-only="editor.readOnly.value"
                :selected-segment-id="selectedSegmentId"
                :selected-height="selectedHeight"
                @select="selectSegment"
                @select-height="selectHeight"
                @width="setWidth"
                @kind="setKind"
                @height="setHeight"
                @add-segment="addSegment"
                @remove-segment="removeSegment"
                @move-segment="moveSegment"
                @note="setSegmentNote"
              />
              <div class="space-y-1">
                <p class="text-muted-foreground text-xs font-bold uppercase">
                  {{ $t('records.measureEdit.windowNote') }}
                </p>
                <MeasureNote
                  :model-value="selectedWindow.note"
                  :label="$t('records.measureEdit.windowNote')"
                  :disabled="editor.readOnly.value"
                  @commit="setWindowNote"
                />
              </div>
              <MeasureProducts
                v-if="layerCatalog"
                ref="productsRef"
                :win="selectedWindow"
                :rooms="rooms"
                :catalog="layerCatalog"
                :ribbon-spacing-cm="state?.settings.ribbonSpacingCm ?? null"
                :read-only="editor.readOnly.value"
                @edit="editRooms"
              />
            </template>
            <p v-else class="text-muted-foreground text-sm" data-testid="no-window-selected">
              {{ $t('records.measureEdit.canvas.emptyRoom') }}
            </p>
          </aside>

          <MeasurePanelHandle
            side="left"
            :open="roomListOpen"
            :edge="handleEdge(roomListOpen, roomListWidth)"
            @toggle="roomListOpen = !roomListOpen"
          />
          <MeasurePanelHandle
            side="right"
            :open="propertiesOpen"
            :edge="handleEdge(propertiesOpen, propertiesWidth)"
            @toggle="propertiesOpen = !propertiesOpen"
          />
        </div>
      </template>
    </QueryState>

    <MeasureProductQuickMenu
      v-if="quickMenu && quickWindow && layerCatalog"
      :key="`${quickMenu.windowId}-${quickMenu.x}-${quickMenu.y}`"
      :win="quickWindow"
      :layer-ids="quickMenu.layerIds"
      :x="quickMenu.x"
      :y="quickMenu.y"
      :catalog="layerCatalog"
      :ribbon-spacing-cm="state?.settings.ribbonSpacingCm ?? null"
      @close="quickMenu = null"
      @edit="editRooms"
      @open-pricing="(id) => quickOpen('pricing', id)"
      @open-options="(id) => quickOpen('options', id)"
    />
  </div>
</template>
