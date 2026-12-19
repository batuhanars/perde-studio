<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next'
import { formatOrderNumber } from '@shared/domain/order'
import { setNoteInRooms, type LayerEditCatalog } from '@shared/domain/layerEdits'
import type { QuantityCatalog } from '@shared/domain/quantity'
import { withUpdatedRooms } from '@shared/domain/roomTree'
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
import MeasureRoomCanvas from './measure/MeasureRoomCanvas.vue'
import MeasureRoomList from './measure/MeasureRoomList.vue'
import MeasureNote from './measure/MeasureNote.vue'
import MeasureProducts from './measure/MeasureProducts.vue'
import MeasureWindowForm from './measure/MeasureWindowForm.vue'

/**
 * Ölçüyü Düzenle (Web D4a, `/orders/:id/measure`): üç parça: sol oda/pencere listesi, orta çizim, sağ özellikler.
 * Değişiklikler otomatik yazılır (sayı kutuları odak çıkışında/Enter'da, seçimler anında); durum "Kaydediliyor… /
 * Kaydedildi / Kaydedilemedi". Tutuş girişte alınır, etkinlik sürdükçe tazelenir; yitirilirse salt okunur olur.
 */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()

const orderId = computed(() => String(route.params.id))
const editor = useMeasureEditor(() => orderId.value)
const state = computed(() => editor.companyData.data.value)
const order = computed(() => editor.draft.value)
const customer = computed(
  () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)

/** `undefined` = henüz seçim yok (ilk pencere gösterilir); `null` = bilerek boş (silinen pencereden sonra). */
const selectedWindowId = ref<string | null | undefined>(undefined)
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

const allWindows = computed(() => order.value?.rooms.flatMap((room) => room.windows) ?? [])
const selectedWindow = computed(() => {
  if (selectedWindowId.value === null) return null
  if (selectedWindowId.value === undefined) return allWindows.value[0] ?? null
  return allWindows.value.find((w) => w.id === selectedWindowId.value) ?? null
})
const selectedRoom = computed(
  () =>
    order.value?.rooms.find((room) =>
      room.windows.some((w) => w.id === selectedWindow.value?.id),
    ) ?? null,
)
const selectedWindowNumber = computed(
  () => (selectedRoom.value?.windows.findIndex((w) => w.id === selectedWindow.value?.id) ?? 0) + 1,
)
watch(selectedWindow, (win) => {
  if (selectedTarget.value !== null && selectedTarget.value.windowId !== win?.id)
    selectedTarget.value = null
})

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
function setWindowNote(text: string): void {
  const win = selectedWindow.value
  if (!win) return
  editRooms((rooms) => setNoteInRooms(rooms, win.id, { kind: 'window' }, text))
}

function selectWindow(id: string): void {
  selectedWindowId.value = id
  selectedTarget.value = null
}

function selectTarget(target: MeasureTarget): void {
  selectedWindowId.value = target.windowId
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
function addRoom(): void {
  editor.edit((o) => markMeasuring(withUpdatedRooms(o, (rooms) => addRoomToRooms(rooms).rooms)))
}

function renameRoom(roomId: string, name: string): void {
  editRooms((rooms) => renameRoomInRooms(rooms, roomId, name))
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
    })
    if (!ok) return
  }
  if (room.windows.some((w) => w.id === selectedWindow.value?.id)) selectedWindowId.value = null
  editRooms((rooms) => removeRoomFromRooms(rooms, roomId))
}

function addWindow(roomId: string): void {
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
    })
    if (!ok) return
  }
  // Seçim aynı odanın başka penceresine, yoksa boşa düşer.
  selectedWindowId.value = room.windows.find((w) => w.id !== win.id)?.id ?? null
  editRooms((rooms) => removeWindowFromRooms(rooms, win.id))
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

function backToOrder(): void {
  void router.push({ name: 'order', params: { id: orderId.value } })
}

// Çıkış: önce bekleyen yazmaları yaz; yazılamıyorsa onayla. Sonra tutuşu bırak.
onBeforeRouteLeave(async () => {
  if (editor.phase.value === 'editing' || editor.dirty.value) {
    const saved = await editor.flush()
    if (!saved || editor.dirty.value) {
      const leave = await confirm({
        title: t('records.measureEdit.leave.title'),
        description: t('records.measureEdit.leave.description'),
        confirmLabel: t('records.measureEdit.leave.confirm'),
        cancelLabel: t('records.measureEdit.leave.cancel'),
        variant: 'destructive',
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
    class="flex h-screen min-h-0 flex-col"
    @focusin.capture="editor.markActive()"
    @pointerdown.capture="editor.markActive()"
  >
    <QueryState
      :pending="editor.companyData.isPending.value"
      :failed="editor.companyData.isError.value"
      error-text=""
      @retry="editor.companyData.refetch()"
    >
      <p v-if="editor.phase.value === 'notfound'" class="text-muted-foreground p-6 text-sm">
        {{ $t('records.order.notFound') }}
      </p>

      <div v-else-if="editor.phase.value === 'locked'" class="space-y-3 p-6">
        <AlertMessage variant="error">{{ $t('records.measureEdit.lockedOrder') }}</AlertMessage>
        <Button variant="outline" @click="backToOrder">{{ $t('records.measureEdit.back') }}</Button>
      </div>

      <div v-else-if="editor.phase.value === 'blocked'" class="space-y-3 p-6">
        <AlertMessage variant="error">
          {{
            startErrorText ??
            (editor.blockedBy.value
              ? $t('records.writeErrors.edit_held', { name: editor.blockedBy.value })
              : $t('records.writeErrors.edit_held_unknown'))
          }}
        </AlertMessage>
        <Button variant="outline" @click="backToOrder">{{ $t('records.measureEdit.back') }}</Button>
      </div>

      <p
        v-else-if="editor.phase.value === 'starting' || !order"
        class="text-muted-foreground p-6 text-sm"
      >
        {{ $t('records.measureEdit.starting') }}
      </p>

      <template v-else>
        <header class="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2">
          <h1 class="text-foreground text-lg font-bold tracking-tight">
            {{ customer?.name ?? '—' }} {{ formatOrderNumber(order.number) }} ·
            {{ $t('records.measureEdit.title') }}
          </h1>
          <div class="flex items-center gap-3">
            <p
              class="text-muted-foreground text-sm"
              :class="editor.status.value === 'failed' ? 'text-destructive font-semibold' : ''"
              role="status"
              aria-live="polite"
              data-testid="save-status"
            >
              {{ statusText }}
            </p>
            <Button
              v-if="editor.status.value === 'failed'"
              size="sm"
              variant="outline"
              :disabled="editor.readOnly.value"
              @click="editor.retry()"
            >
              {{ $t('records.measureEdit.status.retry') }}
            </Button>
            <Button size="sm" @click="backToOrder">
              {{ $t('records.measureEdit.finish') }}
            </Button>
          </div>
        </header>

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

        <!-- Geniş ekranda üç sütun (oda listesi · tuval · form), dar ekranda form tuvalin altına iner. -->
        <div
          class="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)_minmax(18rem,24rem)] lg:overflow-hidden"
        >
          <div class="p-3 lg:overflow-y-auto lg:border-r">
            <MeasureRoomList
              :rooms="order.rooms"
              :selected-window-id="selectedWindow?.id ?? null"
              :read-only="editor.readOnly.value"
              @select="selectWindow"
              @add-room="addRoom"
              @rename-room="renameRoom"
              @remove-room="removeRoom"
              @add-window="addWindow"
            />
          </div>

          <div class="h-[55vh] min-h-0 border-y lg:h-auto lg:border-y-0">
            <MeasureRoomCanvas
              v-if="selectedWindow && state"
              :room="selectedRoom"
              :shop="state.settings"
              :selected-window-id="selectedWindow.id"
              :selected-target="selectedTarget"
              :read-only="editor.readOnly.value"
              @select-window="selectWindow"
              @select-target="selectTarget"
              @commit-width="setWidthIn"
              @commit-height="setHeightIn"
            />
            <p
              v-else-if="order.rooms.length > 0"
              class="text-muted-foreground p-4 text-sm"
              data-testid="no-window-selected"
            >
              {{ $t('records.measureEdit.structure.pickWindow') }}
            </p>
          </div>

          <aside v-if="selectedWindow" class="min-w-0 space-y-6 p-4 lg:overflow-y-auto lg:border-l">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-foreground font-bold">
                {{ selectedRoom?.name }} ·
                {{ $t('records.order.measure.window', { n: selectedWindowNumber }) }}
              </h2>
              <Button
                v-if="!editor.readOnly.value"
                variant="outline"
                size="sm"
                class="text-destructive"
                @click="removeWindow"
              >
                <Trash2 />{{ $t('records.measureEdit.structure.deleteWindow') }}
              </Button>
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
              :win="selectedWindow"
              :rooms="order.rooms"
              :catalog="layerCatalog"
              :read-only="editor.readOnly.value"
              @edit="editRooms"
            />
          </aside>
        </div>
      </template>
    </QueryState>
  </div>
</template>
