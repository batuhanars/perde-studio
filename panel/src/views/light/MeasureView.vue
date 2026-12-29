<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import { segmentLabel } from '@shared/domain/measurement'
import { roomMissing } from '@shared/domain/missing'
import { cancelledLabel, formatOrderNumber, lockedLabel } from '@shared/domain/order'
import { quickProductChips } from '@shared/domain/quickProducts'
import { roomHasContent } from '@shared/domain/structureEdits'
import type { Room } from '@shared/domain/types'
import { useMeasureEditor } from '@/composables/useMeasureEditor'
import { useQuickMeasure } from '@/composables/useQuickMeasure'
import { usePendingMeasures } from '@/composables/usePendingMeasures'
import { findProductPlace } from '@/composables/useQuickProduct'
import { notifySuccess } from '@/lib/notify'
import LightHeader from './components/LightHeader.vue'
import MeasureKeypad from './components/MeasureKeypad.vue'
import MeasureProduct from './components/MeasureProduct.vue'
import MeasureRoomSheet from './components/MeasureRoomSheet.vue'
import MeasureWindowCard from './components/MeasureWindowCard.vue'

/**
 * Hızlı Ölçü (telefon): çizim yok, oda sekmeleri ve pencere kartları. Kayıt yolu tam paneldeki ölçü ekranıyla aynıdır
 * (Kaydet yok, tutuş, tek sıra yazma); internet yokken yazılanlar telefonda durur.
 */
const LEAVE_WAIT_MS = 4000

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { confirm } = useConfirm()
const { writeErrorText } = useWriteError()
const { messageFor } = useErrorMessage()
const auth = useAuthStore()
const goBack = useGoBack()

const orderId = computed(() => String(route.params.id))
/** Kullanıcı çakışmada cihazdaki ölçüden vazgeçti. */
let droppedByUser = false
/** Geri tuşu da "hayır" sayılır; telefondaki ölçü ikinci onay olmadan silinmez. */
async function resolveConflict(): Promise<boolean> {
  for (;;) {
    const keepMine = await confirm({
      title: t('light.measure.conflict.title'),
      description: t('light.measure.conflict.description'),
      confirmLabel: t('light.measure.conflict.mine'),
      cancelLabel: t('light.measure.conflict.theirs'),
    })
    if (keepMine) return true
    const drop = await confirm({
      title: t('light.measure.pending.dropTitle'),
      description: t('light.measure.pending.dropDescription'),
      confirmLabel: t('light.measure.pending.drop'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
    })
    if (drop) {
      droppedByUser = true
      return false
    }
  }
}
const { canWrite } = useOwnerWrite()
const isWritable = useOrderWritable()
const editor = useMeasureEditor(() => orderId.value, {
  keepOnDevice: true,
  resolveConflict,
  openReadOnly: (item) => !isWritable(item),
})
const quick = useQuickMeasure(editor)

// Android telefonda bu ekran yalnız gönderilmemiş ölçü için açıktır: ölçü gidince ya da silinince kapanır.
const { appOnly } = usePanelView()
const { orderIds: pendingIds } = usePendingMeasures()
watchEffect(() => {
  if (!appOnly.value || route.name !== 'order-measure') return
  // `starting` sürerken çıkılmaz: tutuş henüz bırakılamaz.
  if (editor.phase.value === 'starting' || editor.dirty.value) return
  if (pendingIds.value.includes(orderId.value)) return
  if (!droppedByUser) notifySuccess(t('light.measure.pending.sent'))
  void router.replace({ name: 'get-app' })
})
const { rooms, room, active, activeWindow, text, typed, catalog } = quick

const order = computed(() => editor.draft.value)
const customer = computed(
  () =>
    editor.companyData.data.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
)
const orderPage = computed(() => ({ name: 'order', params: { id: orderId.value } }))

const statusText = computed(() => {
  if (editor.waitingForNetwork.value) return t('light.measure.status.waiting')
  if (editor.status.value === 'idle') return null
  return t(`records.measureEdit.status.${editor.status.value}`)
})
const subtitle = computed(() =>
  order.value
    ? [t('light.jobs.number', { number: formatOrderNumber(order.value.number) }), statusText.value]
        .filter(Boolean)
        .join(' · ')
    : undefined,
)
/** Ağ dışı hata: beklemekle geçmez, kullanıcı görmeli. */
const saveErrorText = computed(() =>
  editor.saveError.value && !editor.waitingForNetwork.value && !editor.readOnly.value
    ? writeErrorText(editor.saveError.value)
    : null,
)
/** Salt okunur açılışın nedeni. Sonradan devralma ayrıdır (`lostText`, Düzenlemeye Devam Et). */
const viewText = computed(() => {
  const phase = editor.phase.value
  if ((phase !== 'locked' && phase !== 'blocked') || !order.value) return null
  const closed = cancelledLabel(order.value) ?? lockedLabel(order.value)
  if (closed) return t('light.measure.view.closed', { label: closed })
  if (order.value.archivedAt !== null) return t('light.measure.view.archived')
  if (!canWrite.value) return t('light.measure.view.account')
  if (editor.startError.value) return writeErrorText(editor.startError.value)
  return editor.blockedBy.value
    ? t('light.measure.view.held', { name: editor.blockedBy.value })
    : t('light.measure.view.reopen')
})

const needsAttention = (item: Room) =>
  item.windows.length === 0 || roomMissing(item).measurements > 0

// --- Oda penceresi ---

const roomSheet = ref<'add' | 'edit' | null>(null)
function tapRoom(item: Room): void {
  if (item.id === room.value?.id && !editor.readOnly.value) {
    quick.close()
    roomSheet.value = 'edit'
  } else quick.selectRoom(item.id)
}
function openAddRoom(): void {
  quick.close()
  roomSheet.value = 'add'
}
function addRoom(name: string): void {
  roomSheet.value = null
  quick.addRoom(name)
}
function renameRoom(name: string): void {
  roomSheet.value = null
  if (!room.value || room.value.name === name.trim()) return
  quick.renameRoom(room.value.id, name)
  notifySuccess(t('light.measure.roomRenamed'))
}
async function removeRoom(): Promise<void> {
  const target = room.value
  roomSheet.value = null
  if (!target) return
  if (roomHasContent(target)) {
    const ok = await confirm({
      title: t('records.measureEdit.structure.deleteRoomTitle'),
      description: t('records.measureEdit.structure.deleteRoomDescription', { name: target.name }),
      confirmLabel: t('records.measureEdit.structure.deleteRoomConfirm'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
    })
    if (!ok) return
  }
  quick.removeRoom(target.id)
  notifySuccess(t('light.measure.roomDeleted'))
}

// --- Pencere kartları ve tuş takımı ---

type Card = InstanceType<typeof MeasureWindowCard>
const cards = new Map<string, Card>()
function setCard(id: string, card: unknown): void {
  if (card) cards.set(id, card as Card)
  else cards.delete(id)
}
const activeSegment = computed(() => {
  const field = active.value?.field
  return field?.kind === 'width'
    ? (activeWindow.value?.widthSegments.find((s) => s.id === field.segmentId) ?? null)
    : null
})
const canDropWall = computed(
  () => activeSegment.value?.kind === 'wall' && (activeWindow.value?.widthSegments.length ?? 0) > 1,
)
const canCopyLeft = computed(() => {
  const field = active.value?.field
  return (
    field?.kind === 'height' && field.side === 'right' && activeWindow.value?.leftHeight !== null
  )
})
const keypadTitle = computed(() => {
  const field = active.value?.field
  if (!field || !room.value || !activeWindow.value) return ''
  const n = room.value.windows.indexOf(activeWindow.value) + 1
  const place = `${room.value.name}, ${t('records.measureEdit.canvas.window', { n })}`
  if (field.kind === 'done') return `${place}: ${t('light.measure.product')}`
  const label = activeSegment.value
    ? segmentLabel(activeSegment.value)
    : t(
        field.kind === 'height' && field.side === 'right'
          ? 'records.measureEdit.canvas.heightRight'
          : 'records.measureEdit.canvas.heightLeft',
      )
  return `${place}: ${label}`
})
function writeNote(): void {
  const id = active.value?.windowId
  quick.close()
  if (id) cards.get(id)?.focusNote()
}
async function copyWindow(): Promise<void> {
  const id = active.value ? quick.copyWindow(active.value.windowId) : null
  await nextTick()
  if (id) cards.get(id)?.reveal()
}

// --- Perdeler ---
// Ürün sayfası ve katalog adreste durur (`?product=…&catalog=1`): telefonun geri tuşu birer adım geri gider.

const chips = computed(() => (activeWindow.value ? quickProductChips(activeWindow.value) : []))
/** Çip her dokunuşta bir ürün daha ekler; hızlı çift dokunuş ikincisini eklemez. */
const DOUBLE_TAP_MS = 600
let lastAddAt = 0
function pickProduct(windowId: string, key: string): void {
  if (Date.now() - lastAddAt < DOUBLE_TAP_MS) return
  lastAddAt = Date.now()
  const added = quick.addProduct(windowId, key)
  if (added !== null) openProduct(added)
}

const collapsed = ref(new Set<string>())
function fold(windowId: string): void {
  if (active.value?.field.kind === 'done') quick.close()
  const next = new Set(collapsed.value)
  if (!next.delete(windowId)) next.add(windowId)
  collapsed.value = next
}

const measurePage = computed(() => ({ name: 'order-measure', params: { id: orderId.value } }))
const productId = computed(() =>
  typeof route.query.product === 'string' ? route.query.product : null,
)
const productPlace = computed(() =>
  productId.value === null ? null : findProductPlace(rooms.value, productId.value),
)
const productPage = ref<InstanceType<typeof MeasureProduct> | null>(null)
function openProduct(product: string): void {
  quick.close()
  void router.push({ ...measurePage.value, query: { product } })
}
const chooseFabric = () =>
  void router.push({
    ...measurePage.value,
    query: { product: productId.value ?? undefined, catalog: '1' },
  })
const backToProduct = () =>
  goBack({ ...measurePage.value, query: { product: productId.value ?? undefined } })
const replaceProduct = (product: string) =>
  void router.replace({ ...measurePage.value, query: { product } })

// Ürün sayfasından dönünce penceresi görünür.
watch(productPlace, async (now, before) => {
  if (now !== null || !before) return
  quick.selectRoom(before.room.id)
  await nextTick()
  cards.get(before.win.id)?.reveal()
})

function commitTyped(): void {
  quick.commit()
  productPage.value?.commit()
}

/** `?window=…` (eksik listesinden): pencerenin ilk boş ölçüsü açılır. */
async function openMissing(windowId: string): Promise<void> {
  const target = rooms.value.find((item) => item.windows.some((win) => win.id === windowId))
  const win = target?.windows.find((item) => item.id === windowId)
  if (!target || !win) return
  quick.selectRoom(target.id)
  const segment = win.widthSegments.find((item) => item.width === null)
  if (segment) quick.openWidth(win.id, segment.id)
  else if (win.leftHeight === null) quick.openHeight(win.id, 'left')
  else if (win.rightHeight === null) quick.openHeight(win.id, 'right')
  await nextTick()
  cards.get(win.id)?.reveal()
}

// Oda yoksa ilk iş oda eklemektir.
watch(
  editor.phase,
  (phase) => {
    if (phase !== 'editing') return
    if (rooms.value.length === 0) roomSheet.value = 'add'
    else if (typeof route.query.window === 'string') void openMissing(route.query.window)
  },
  { immediate: true },
)
// Uygulama arkaya alınırken yazılmakta olan sayı da saklanır.
useEventListener(document, 'visibilitychange', () => {
  if (document.visibilityState === 'hidden') commitTyped()
})
useEventListener(window, 'pagehide', commitTyped)

onBeforeRouteLeave(async () => {
  if (!auth.isAuthenticated) return true
  commitTyped()
  if (editor.dirty.value && editor.status.value !== 'failed') {
    const wait = new Promise((resolve) => setTimeout(resolve, LEAVE_WAIT_MS))
    await Promise.race([editor.flush(), wait])
  }
  if (editor.dirty.value && !editor.keptOnDevice.value) {
    const leave = await confirm({
      title: t('records.measureEdit.leave.title'),
      description: t('records.measureEdit.leave.description'),
      confirmLabel: t('records.measureEdit.leave.confirm'),
      cancelLabel: t('records.measureEdit.leave.cancel'),
      variant: 'destructive',
    })
    if (!leave) return false
  }
  await editor.finish()
  return true
})
</script>

<template>
  <div
    class="flex h-full flex-col"
    @focusin.capture="editor.markActive()"
    @pointerdown.capture="editor.markActive()"
  >
    <LightHeader
      v-if="!productPlace"
      :title="order ? (customer?.name ?? '—') : t('light.measure.title')"
      :subtitle="subtitle"
      :back="orderPage"
    >
      <Button v-if="order" variant="secondary" class="h-11" @click="goBack(orderPage)">
        {{ t('light.measure.finish') }}
      </Button>
    </LightHeader>

    <p v-if="viewText" class="bg-muted shrink-0 border-b px-4 py-2 text-sm" role="status">
      {{ viewText }}
    </p>

    <QueryState
      skeleton="rows"
      :pending="editor.companyData.isPending.value"
      :failed="editor.companyData.isError.value && !editor.companyData.data.value"
      :error-text="messageFor(editor.companyData.error.value, 'records.errors')"
      @retry="editor.companyData.refetch()"
    >
      <p v-if="editor.phase.value === 'notfound'" class="text-muted-foreground p-4 text-sm">
        {{ t('records.order.notFound') }}
      </p>
      <LoadingSkeleton v-else-if="editor.phase.value === 'starting' || !order" variant="rows" />

      <template v-else>
        <div v-if="!productPlace" class="flex shrink-0 items-center gap-2 border-b py-2 pr-4 pl-4">
          <div
            class="flex min-w-0 flex-1 [scrollbar-width:none] gap-2 overflow-x-auto p-0.5"
            role="group"
            :aria-label="t('light.measure.rooms')"
          >
            <button
              v-for="item in rooms"
              :key="item.id"
              type="button"
              class="focus-visible:ring-ring flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 font-semibold whitespace-nowrap outline-none focus-visible:ring-3"
              :class="item.id === room?.id && 'bg-primary border-primary text-primary-foreground'"
              :aria-pressed="item.id === room?.id"
              @click="tapRoom(item)"
            >
              {{ item.name }}
              <span v-if="needsAttention(item)" class="size-2 rounded-full bg-amber-500">
                <span class="sr-only">{{ t('light.measure.missing') }}</span>
              </span>
            </button>
          </div>
          <Button
            v-if="!editor.readOnly.value"
            variant="secondary"
            class="h-11 shrink-0 rounded-full px-3"
            @click="openAddRoom"
          >
            <Plus aria-hidden="true" />{{ t('light.measure.room') }}
          </Button>
        </div>

        <div class="shrink-0 space-y-2 p-3 empty:hidden">
          <p
            v-if="editor.waitingForNetwork.value"
            class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            role="status"
          >
            {{ t(editor.keptOnDevice.value ? 'light.measure.offline' : 'light.measure.notKept') }}
          </p>
          <div v-if="saveErrorText" class="space-y-2">
            <AlertMessage variant="error">{{ saveErrorText }}</AlertMessage>
            <Button variant="outline" class="h-11 w-full" @click="editor.retry()">
              {{ t('records.measureEdit.status.retry') }}
            </Button>
          </div>
          <div v-if="editor.lostText.value" class="space-y-2" role="alert">
            <p class="font-semibold">{{ editor.lostText.value }}</p>
            <Button class="h-11 w-full" :disabled="editor.resuming.value" @click="editor.resume()">
              {{ t('records.measureEdit.resume') }}
            </Button>
          </div>
        </div>

        <MeasureProduct
          v-if="productPlace && productId && catalog"
          :key="productId"
          ref="productPage"
          :quick="quick"
          :place="productPlace"
          :layer-id="productId"
          :catalog="catalog"
          :choosing="route.query.catalog === '1'"
          :read-only="editor.readOnly.value"
          @close="goBack(measurePage)"
          @back="backToProduct"
          @choose="chooseFabric"
          @open="replaceProduct"
        />
        <template v-else>
          <div class="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
            <div v-if="!room" class="space-y-3 py-8 text-center">
              <p class="text-muted-foreground">
                {{ t('records.measureEdit.canvas.emptyRooms') }}
              </p>
              <Button v-if="!editor.readOnly.value" class="h-12" @click="openAddRoom">
                <Plus aria-hidden="true" />{{ t('records.measureEdit.structure.addRoom') }}
              </Button>
            </div>
            <template v-else>
              <MeasureWindowCard
                v-for="(win, index) in room.windows"
                :key="win.id"
                :ref="(card) => setCard(win.id, card)"
                :win="win"
                :catalog="catalog"
                :number="index + 1"
                :field="active?.windowId === win.id ? active.field : null"
                :text="text"
                :fresh="!typed"
                :collapsed="collapsed.has(win.id)"
                :read-only="editor.readOnly.value"
                @width="(segmentId) => quick.openWidth(win.id, segmentId)"
                @height="(side) => quick.openHeight(win.id, side)"
                @add-segment="(kind) => quick.addSegment(win.id, kind)"
                @remove-segment="(segmentId) => quick.removeSegment(win.id, segmentId)"
                @move-segment="(segmentId) => quick.moveSegmentUp(win.id, segmentId)"
                @remove="quick.removeWindow(win.id)"
                @note="(note) => quick.setNote(win.id, note)"
                @note-focus="quick.close()"
                @product="openProduct"
                @products="quick.openDone(win.id)"
                @fold="fold(win.id)"
              />
              <Button
                v-if="!editor.readOnly.value"
                variant="ghost"
                class="text-primary h-12 px-2"
                @click="quick.addWindow()"
              >
                <Plus aria-hidden="true" />{{ t('records.measureEdit.structure.addWindow') }}
              </Button>
            </template>
          </div>

          <MeasureKeypad
            v-if="active"
            :title="keypadTitle"
            :done="active.field.kind === 'done'"
            :can-drop-wall="canDropWall"
            :can-copy-left="canCopyLeft"
            @key="quick.press"
            @next="quick.next()"
            @skip="quick.skip()"
            @drop-wall="quick.dropActiveWall()"
            @same-as-left="quick.sameAsLeft()"
            @close="quick.close()"
            @note="writeNote"
            @copy="copyWindow"
            @add-window="quick.addWindow()"
          >
            <div
              class="mb-2 flex max-h-[34dvh] flex-wrap gap-1.5 overflow-y-auto overscroll-contain"
              role="group"
              :aria-label="t('light.measure.products')"
            >
              <Button
                v-for="chip in chips"
                :key="chip.key"
                variant="outline"
                class="h-11 px-3"
                :class="chip.count > 0 && 'border-primary bg-accent'"
                @click="pickProduct(active.windowId, chip.key)"
              >
                {{ chip.count > 0 ? `${chip.label} (${chip.count})` : chip.label }}
              </Button>
            </div>
          </MeasureKeypad>
        </template>
      </template>
    </QueryState>

    <MeasureRoomSheet
      :mode="roomSheet"
      :room="room"
      @close="roomSheet = null"
      @add="addRoom"
      @rename="renameRoom"
      @remove="removeRoom"
    />
  </div>
</template>
