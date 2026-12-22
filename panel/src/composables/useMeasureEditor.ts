import { useQueryClient } from '@tanstack/vue-query'
import {
  holdLapsedLocally,
  holdLostText,
  holdOutcome,
  shouldRefreshHold,
  type HoldOutcome,
} from '@shared/domain/editSession'
import {
  clearRoomHistory,
  withRoomSnapshot,
  mapHistoryRooms,
  recordStep,
  redoStep,
  undoStep,
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  type HistoryByRoom,
} from '@shared/domain/editHistory'
import type { Order } from '@shared/domain/order'
import type { Room } from '@shared/domain/types'
import { buildPushPayloadFromRows, type LocalRowEntry } from '@shared/sync/pushPayload'
import { createWriteQueue, type WriteQueue, type WriteQueueState } from '@shared/sync/writeQueue'
import { api } from '@/lib/api'
import { classifyError, ApiError } from '@/lib/errors'
import { getPanelClientId } from '@/lib/clientId'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { useCancelledGuard } from '@/composables/useCancelledGuard'

/** Tutuşun yenileme/düşme kontrolü bu aralıkla bakılır (kural `shared/domain/editSession.ts`te). */
const HOLD_CHECK_MS = 20_000
/** Başkasının devralıp devralmadığına bu aralıkla bakılır. */
const STATUS_CHECK_MS = 60_000

export type EditorPhase =
  /** Veri geliyor ya da tutuş alınıyor. */
  | 'starting'
  /** Düzenlenebilir. */
  | 'editing'
  /** Tutuş yitirildi: görülür, yazılamaz. */
  | 'readonly'
  /** Tutuş başkasında; hiç başlanamadı. */
  | 'blocked'
  /** Tamamlanmış sipariş: önce "Düzenlemek için aç". */
  | 'locked'
  | 'notfound'

/** Ekran, seçili pencereyi geri al kaydına yazdırmak ve geri yüklemede seçimi döndürmek için bağlanır. */
export interface SelectionBinding {
  selectedWindowId: () => string | null
  restore: (roomId: string, selectedWindowId: string | null) => void
}

/**
 * Panel ölçü düzenleyicisinin oturumu (Web D4a3, D7e): tutuşu alır, taslağı tutar, değişiklikleri TEK SIRA yazma kuyruğuyla
 * (`shared/sync/writeQueue.ts`) kendiliğinden yazar (tablet modeli: Kaydet yok), tutuşu etkinlik varken tazeler, yitirince
 * salt okunura geçer. Geri al / ileri al oda başınadır ve geri alınan değişiklik de sıradan bir düzenleme gibi yazılır; oda
 * geçmişi oda değişince korunur (sayfadan çıkınca biter). Kurallar shared'da (saf, jest'li); burası Vue ve ağ yapıştırıcısıdır.
 */
export function useMeasureEditor(orderId: MaybeRefOrGetter<string>) {
  const queryClient = useQueryClient()
  const assertNotCancelled = useCancelledGuard()
  const companyData = useCompanyData()

  const phase = ref<EditorPhase>('starting')
  const draft = shallowRef<Order | null>(null)
  const historyByRoom = shallowRef<HistoryByRoom>({})
  const queueState = ref<WriteQueueState>({ status: 'idle', dirty: false, error: null })
  const lost = ref<HoldOutcome | null>(null)
  const blockedBy = ref<string | null>(null)
  const startError = ref<unknown>(null)
  const resuming = ref(false)

  let queue: WriteQueue | null = null
  let lastRefreshAt = 0
  let lastActivityAt: number | null = null
  let lastStatusAt = Date.now()
  let binding: SelectionBinding | null = null

  const readOnly = computed(() => phase.value !== 'editing')
  const dirty = computed(() => queueState.value.dirty)
  const saveError = computed(() =>
    queueState.value.status === 'failed' ? queueState.value.error : null,
  )
  const lostText = computed(() =>
    lost.value === null ? null : holdLostText(lost.value, dirty.value),
  )

  function bindSelection(next: SelectionBinding): void {
    binding = next
  }

  function write(rows: LocalRowEntry[]): Promise<void> {
    try {
      assertNotCancelled(rows) // iptal sipariş yazma kapısı (Teslim Revize BE2)
    } catch (error) {
      return Promise.reject(error)
    }
    const built = buildPushPayloadFromRows(rows)
    if (!built.ok) return Promise.reject(new ApiError('write_rejected', built.detail))
    return api.companyData.push(built.payload)
  }

  function onQueueChange(state: WriteQueueState): void {
    queueState.value = state
    draft.value = queue?.draft ?? draft.value
    // Sunucu "başkası düzenliyor" dediyse tutuş yitirilmiştir (tabletin devralması).
    if (state.status === 'failed' && classifyError(state.error) === 'edit_held') loseHold('other')
  }

  function loseHold(outcome: HoldOutcome): void {
    if (outcome === 'mine' || phase.value === 'readonly') return
    lost.value = outcome
    phase.value = 'readonly'
  }

  // --- Düzenleme, geri al / ileri al ---

  function changedRoomIds(before: Order, after: Order): string[] {
    const ids = new Set<string>()
    for (const room of after.rooms)
      if (before.rooms.find((r) => r.id === room.id) !== room) ids.add(room.id)
    for (const room of before.rooms)
      if (!after.rooms.some((r) => r.id === room.id)) ids.add(room.id)
    return [...ids]
  }

  /**
   * Düzenleme: taslağa uygulanır, kuyruk farkı yazar; değişen odanın geçmişine tek adım yazılır (`recordHistory: false`:
   * oda listesi işleri geri al'a girmez). Salt okunurken yok sayılır. Geçmiş kaydı seçimi DÜZENLEMEDEN ÖNCE okur.
   */
  function edit(change: (order: Order) => Order, options: { recordHistory?: boolean } = {}): void {
    if (queue === null || phase.value !== 'editing') return
    markActive()
    const before = queue.draft
    const after = change(before)
    if (after === before) return
    if (options.recordHistory !== false) {
      for (const roomId of changedRoomIds(before, after)) {
        const roomBefore = before.rooms.find((r) => r.id === roomId)
        const roomAfter = after.rooms.find((r) => r.id === roomId)
        if (roomBefore && roomAfter)
          historyByRoom.value = recordStep(
            historyByRoom.value,
            roomId,
            { room: roomBefore, selectedWindowId: binding?.selectedWindowId() ?? null },
            roomAfter,
          )
      }
    }
    queue.edit(after)
    draft.value = queue.draft
  }

  function stepHistory(roomId: string | null, direction: 'undo' | 'redo'): void {
    if (queue === null || phase.value !== 'editing' || roomId === null) return
    const room = queue.draft.rooms.find((r) => r.id === roomId)
    if (!room) return
    markActive()
    const current = { room, selectedWindowId: binding?.selectedWindowId() ?? null }
    const result = (direction === 'undo' ? undoStep : redoStep)(
      historyByRoom.value,
      roomId,
      current,
    )
    if (result === null) return
    historyByRoom.value = result.history
    // Geri alınan oda sıradan bir düzenleme gibi taslağa girer ve kuyruk farkı yazar (silmeyi geri al: aynı kimlikler, deleted=false).
    queue.edit(withRoomSnapshot(queue.draft, result.restore.room))
    draft.value = queue.draft
    binding?.restore(roomId, result.restore.selectedWindowId)
  }
  const undo = (roomId: string | null) => stepHistory(roomId, 'undo')
  const redo = (roomId: string | null) => stepHistory(roomId, 'redo')
  const canUndo = (roomId: string | null) =>
    phase.value === 'editing' && historyCanUndo(historyByRoom.value, roomId)
  const canRedo = (roomId: string | null) =>
    phase.value === 'editing' && historyCanRedo(historyByRoom.value, roomId)

  /** Silinen odanın geçmişi atılır. */
  function forgetRoom(roomId: string): void {
    historyByRoom.value = clearRoomHistory(historyByRoom.value, roomId)
  }

  /** Ad değişince geçmiş kayıtları da yeni adı taşır; geri al yeni adı eski hâline döndürmesin. */
  function carryRoomChange(roomId: string, change: (room: Room) => Room): void {
    historyByRoom.value = mapHistoryRooms(historyByRoom.value, roomId, change)
  }

  function markActive(): void {
    lastActivityAt = Date.now()
  }

  function begin(order: Order): void {
    queue = createWriteQueue(order, write, onQueueChange)
    draft.value = order
    historyByRoom.value = {}
    queueState.value = queue.state()
    lost.value = null
    phase.value = 'editing'
  }

  async function claim(): Promise<'mine' | 'other' | 'none'> {
    const result = await api.editHold.claim(toValue(orderId), false)
    queryClient.setQueryData(['order-edit-hold', toValue(orderId)], result.holder)
    if (result.heldByMe) return 'mine'
    if (result.holder !== null) {
      blockedBy.value = result.holder.fullName
      return 'other'
    }
    return 'none'
  }

  async function start(): Promise<void> {
    const order = companyData.data.value?.orders.find((o) => o.id === toValue(orderId))
    if (!order) {
      phase.value = 'notfound'
      return
    }
    if (order.lockedAt !== null || order.cancelledAt !== null) {
      phase.value = 'locked'
      return
    }
    try {
      const outcome = await claim()
      if (outcome === 'other') {
        phase.value = 'blocked'
        return
      }
      if (outcome === 'none') {
        // Tutuş verilmedi ve kimsede değil (sunucu tutuşsuz yazımı kabul eder ama panel düzenlemesi tutuşsuz açılmaz).
        throw new ApiError('write_rejected')
      }
    } catch (error) {
      startError.value = error
      phase.value = 'blocked'
      return
    }
    lastRefreshAt = Date.now()
    lastActivityAt = null
    begin(order)
  }

  // Veri ilk geldiğinde başla.
  let startedOnce = false
  const stopWatch = watch(
    () => [companyData.data.value, toValue(orderId)] as const,
    ([data]) => {
      if (data === undefined || phase.value !== 'starting' || startedOnce) return
      startedOnce = true
      void start()
    },
    { immediate: true },
  )

  /** Düzenlemeye Devam Et: tutuşu yeniden al; başkasındaysa olduğu gibi kalır. */
  async function resume(): Promise<boolean> {
    if (phase.value !== 'readonly' || resuming.value) return false
    resuming.value = true
    try {
      const outcome = await claim()
      if (outcome !== 'mine') {
        lost.value = outcome === 'other' ? 'other' : 'lapsed'
        return false
      }
      lastRefreshAt = Date.now()
      phase.value = 'editing'
      lost.value = null
      if (queue !== null && queue.state().dirty) {
        // Yazılmamış değişiklik var: taslak korunur, yazma yeniden denenir.
        void queue.retry()
        return true
      }
      // Temiz: sunucudaki güncel hâle geç (başkası düzenlemiş olabilir).
      await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      const fresh = companyData.data.value?.orders.find((o) => o.id === toValue(orderId))
      if (fresh) begin(fresh)
      return true
    } catch {
      return false
    } finally {
      resuming.value = false
    }
  }

  async function tick(): Promise<void> {
    if (phase.value !== 'editing') return
    const now = Date.now()
    if (holdLapsedLocally(now, lastRefreshAt)) {
      loseHold('lapsed')
      return
    }
    try {
      // Tablet devralmışsa bunu yazma reddini beklemeden, dakikada bir hafif durum okumasıyla öğren.
      if (now - lastStatusAt >= STATUS_CHECK_MS) {
        lastStatusAt = now
        const holder = await api.editHold.status(toValue(orderId))
        const seen = holdOutcome(holder, getPanelClientId())
        if (seen === 'other') {
          loseHold('other')
          return
        }
      }
      if (!shouldRefreshHold({ now, lastRefreshAt, lastActivityAt })) return
      const result = await api.editHold.claim(toValue(orderId), false)
      const outcome = holdOutcome(result.holder, getPanelClientId())
      if (outcome === 'mine') lastRefreshAt = Date.now()
      else loseHold(outcome)
    } catch {
      // Tazeleme ağda başarısız: bir sonraki turda yeniden denenir; TTL dolarsa yerelde düşer.
    }
  }
  const timer = useIntervalFn(() => void tick(), HOLD_CHECK_MS)

  /** Bekleyen her şeyi yazar; `true` = temiz. */
  async function flush(): Promise<boolean> {
    if (queue === null) return true
    return queue.flush()
  }

  async function retry(): Promise<void> {
    if (queue === null) return
    await queue.retry()
  }

  /** Düzenlemeyi Bitir / sayfadan çıkış: tutuşu bırak, veriyi tazele. */
  async function finish(): Promise<void> {
    timer.pause()
    const wasEditing = phase.value === 'editing'
    if (wasEditing) await api.editHold.release(toValue(orderId)).catch(() => undefined)
    queryClient.setQueryData(['order-edit-hold', toValue(orderId)], null)
    await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    void queryClient.invalidateQueries({ queryKey: ['order-edit-hold', toValue(orderId)] })
  }

  // Sekme kapanırken en iyi çaba bırakma; tutuş zaten 30 dk'da düşer.
  useEventListener(window, 'pagehide', () => {
    if (phase.value === 'editing')
      void api.editHold.release(toValue(orderId)).catch(() => undefined)
  })
  // Tarayıcının yerli uyarısı yalnız yazma yoldayken ya da başarısızken çıkar (nadir olsun).
  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (dirty.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  })
  onBeforeUnmount(stopWatch)

  return {
    phase,
    draft,
    readOnly,
    dirty,
    status: computed(() => queueState.value.status),
    saveError,
    lostText,
    blockedBy,
    startError,
    resuming,
    bindSelection,
    edit,
    undo,
    redo,
    canUndo,
    canRedo,
    forgetRoom,
    carryRoomChange,
    markActive,
    flush,
    retry,
    resume,
    finish,
    companyData,
  }
}
