<script setup lang="ts">
import { formatOrderNumber } from '@shared/domain/order'
import { setNoteInRooms, type LayerEditCatalog } from '@shared/domain/layerEdits'
import type { QuantityCatalog } from '@shared/domain/quantity'
import { withUpdatedRooms } from '@shared/domain/roomTree'
import type { Room, SegmentKind } from '@shared/domain/types'
import {
  setSegmentKindInRooms,
  setSegmentWidthInRooms,
  setWindowHeightInRooms,
} from '@shared/domain/windowEdits'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'
import { useMeasureEditor } from '@/composables/useMeasureEditor'
import MeasureCanvas from './measure/MeasureCanvas.vue'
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

const selectedWindowId = ref<string | null>(null)
const selectedSegmentId = ref<string | null>(null)

const allWindows = computed(() => order.value?.rooms.flatMap((room) => room.windows) ?? [])
const selectedWindow = computed(
  () =>
    allWindows.value.find((w) => w.id === selectedWindowId.value) ?? allWindows.value[0] ?? null,
)
watch(selectedWindow, (win, previous) => {
  if (win?.id !== previous?.id) selectedSegmentId.value = null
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
  selectedSegmentId.value = null
}

function setWidth(segmentId: string, value: number | null): void {
  const win = selectedWindow.value
  const catalog = quantityCatalog.value
  if (!win || !catalog) return
  editor.edit((o) =>
    withUpdatedRooms(o, (rooms) =>
      setSegmentWidthInRooms(rooms, win.id, segmentId, value, catalog),
    ),
  )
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
  if (!win) return
  editor.edit((o) =>
    withUpdatedRooms(o, (rooms) => setWindowHeightInRooms(rooms, win.id, side, value)),
  )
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
    class="space-y-4"
    @focusin.capture="editor.markActive()"
    @pointerdown.capture="editor.markActive()"
  >
    <QueryState
      :pending="editor.companyData.isPending.value"
      :failed="editor.companyData.isError.value"
      error-text=""
      @retry="editor.companyData.refetch()"
    >
      <p v-if="editor.phase.value === 'notfound'" class="text-muted-foreground text-sm">
        {{ $t('records.order.notFound') }}
      </p>

      <div v-else-if="editor.phase.value === 'locked'" class="space-y-3">
        <AlertMessage variant="error">{{ $t('records.measureEdit.lockedOrder') }}</AlertMessage>
        <Button variant="outline" @click="backToOrder">{{ $t('records.measureEdit.back') }}</Button>
      </div>

      <div v-else-if="editor.phase.value === 'blocked'" class="space-y-3">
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
        class="text-muted-foreground text-sm"
      >
        {{ $t('records.measureEdit.starting') }}
      </p>

      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h1 class="text-foreground text-xl font-bold tracking-tight">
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
        </div>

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

        <p v-if="allWindows.length === 0" class="text-muted-foreground text-sm">
          {{ $t('records.order.measure.noRooms') }}
        </p>

        <div
          v-else
          class="grid gap-4 lg:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)_minmax(18rem,24rem)]"
        >
          <MeasureRoomList
            :rooms="order.rooms"
            :selected-window-id="selectedWindow?.id ?? null"
            @select="selectWindow"
          />

          <div v-if="selectedWindow && state" class="min-w-0">
            <MeasureCanvas
              :window="selectedWindow"
              :shop="state.settings"
              :selected-segment-id="selectedSegmentId"
              @select="(id) => (selectedSegmentId = id)"
            />
          </div>

          <aside v-if="selectedWindow" class="min-w-0 space-y-6">
            <MeasureWindowForm
              :window="selectedWindow"
              :read-only="editor.readOnly.value"
              :selected-segment-id="selectedSegmentId"
              @select="(id) => (selectedSegmentId = id)"
              @width="setWidth"
              @kind="setKind"
              @height="setHeight"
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
