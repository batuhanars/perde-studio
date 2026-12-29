import { useQueryClient } from '@tanstack/vue-query'
import {
  holdLapsedLocally,
  holdLostText,
  holdOutcome,
  shouldRefreshHold,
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
import type { EditHoldHolder } from '@shared/domain/editHold'
import type { Order } from '@shared/domain/order'
import type { Room } from '@shared/domain/types'
import { orderChangeRows } from '@shared/sync/orderRowsDiff'
import { buildPushPayloadFromRows, type LocalRowEntry } from '@shared/sync/pushPayload'
import { draftConflicts } from '@shared/sync/draftConflict'
import { createWriteQueue, type WriteQueue, type WriteQueueState } from '@shared/sync/writeQueue'
import { api } from '@/lib/api'
import { classifyError, ApiError } from '@/lib/errors'
import { getPanelClientId } from '@/lib/clientId'
import { readMeasureDraft, removeMeasureDraft, saveMeasureDraft } from '@/lib/measureDrafts'
import { COMPANY_DATA_KEY, companyPullStartedAt } from '@/composables/useCompanyData'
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
  /** İş başkasına geçti: görülür, yazılamaz. */
  | 'readonly'
  /** Tutuş başkasında; hiç başlanamadı. İş `draft`tan canlı izlenir, yazılamaz. */
  | 'blocked'
  /** Tamamlanmış ya da iptal sipariş: `draft`tan görülür, önce "Düzenlemek için aç". */
  | 'locked'
  | 'notfound'

/** Ekran, seçili pencereyi geri al kaydına yazdırmak ve geri yüklemede seçimi döndürmek için bağlanır. */
export interface SelectionBinding {
  selectedWindowId: () => string | null
  restore: (roomId: string, selectedWindowId: string | null) => void
}

export interface MeasureEditorOptions {
  /**
   * İnternetsiz çalışma (telefonda Hızlı Ölçü): yazılmamış değişiklikler cihazda da saklanır (`lib/measureDrafts`), ağ hatası
   * düzenlemeyi durdurmaz, bağlantı gelince kendiliğinden yazılır; ekrandan çıkmak bağlantıyı beklemez.
   */
  keepOnDevice?: boolean
  /** Cihazda bekleyen değişiklik, o arada başka yerden değişmiş bir ölçüye dokunuyor: `true` = cihazdaki kalsın. */
  resolveConflict?: () => Promise<boolean>
  /**
   * Salt okunur açılabilen ekran (telefon): `true` dönerse tutuş istenmez, cihazdaki taslak okunmaz ve yazılmaz. Verildiyse
   * salt okunur açılan ekran sonradan kendiliğinden düzenlemeye geçmez.
   */
  openReadOnly?: (order: Order) => boolean
}

/**
 * Panel ölçü düzenleyicisinin oturumu (Web D4a3, D7e): tutuşu alır, taslağı tutar, değişiklikleri TEK SIRA yazma kuyruğuyla
 * (`shared/sync/writeQueue.ts`) kendiliğinden yazar (tablet modeli: Kaydet yok), tutuşu etkinlik varken tazeler. Süresi
 * dolan tutuş kullanıcı dönünce sessizce yeniden alınır; yalnız iş başkasına geçince salt okunura geçer. Yazılmamış değişiklik
 * yokken başka cihazdan gelenler ekrana kendiliğinden düşer (`followServer`). Geri al / ileri al oda başınadır ve geri alınan değişiklik de sıradan bir düzenleme gibi yazılır; oda
 * geçmişi oda değişince korunur (sayfadan çıkınca biter). Kurallar shared'da (saf, jest'li); burası Vue ve ağ yapıştırıcısıdır.
 */
export function useMeasureEditor(
  orderId: MaybeRefOrGetter<string>,
  options: MeasureEditorOptions = {},
) {
  const auth = useAuthStore()
  const queryClient = useQueryClient()
  const assertNotCancelled = useCancelledGuard()
  const companyData = useCompanyData()

  const phase = ref<EditorPhase>('starting')
  const draft = shallowRef<Order | null>(null)
  const historyByRoom = shallowRef<HistoryByRoom>({})
  const queueState = ref<WriteQueueState>({ status: 'idle', dirty: false, error: null })
  const lost = ref(false)
  const blockedBy = ref<string | null>(null)
  const startError = ref<unknown>(null)
  const resuming = ref(false)

  let queue: WriteQueue | null = null
  let lastRefreshAt = 0
  let lastActivityAt: number | null = null
  let lastStatusAt = Date.now()
  let reacquiring = false
  let lastWriteAt = 0
  /** Yazma sürerken gelen (o yüzden atlanan) sunucu verisi var: yazma bitince yeniden istenir. */
  let missedServerData = false
  let binding: SelectionBinding | null = null
  let finished = false

  const keepOnDevice = options.keepOnDevice === true
  /** Son yazma ağ yüzünden düştü ve değişiklik cihazda bekliyor. */
  const waitingForNetwork = ref(false)
  /** Yazılmamış değişiklik cihazda duruyor mu; `false` iken sekmeyi kapatmak kaybettirir. */
  const keptOnDevice = ref(false)

  const readOnly = computed(() => phase.value !== 'editing')
  const dirty = computed(() => queueState.value.dirty)
  const saveError = computed(() =>
    queueState.value.status === 'failed' ? queueState.value.error : null,
  )
  const lostText = computed(() => (lost.value ? holdLostText(dirty.value) : null))

  function bindSelection(next: SelectionBinding): void {
    binding = next
  }

  async function write(rows: LocalRowEntry[]): Promise<void> {
    assertNotCancelled(rows) // iptal sipariş yazma kapısı (Teslim Revize BE2)
    const built = buildPushPayloadFromRows(rows)
    if (!built.ok) throw new ApiError('write_rejected', built.detail)
    await api.companyData.push(built.payload)
    lastWriteAt = Date.now()
  }

  function syncDevice(state: WriteQueueState): void {
    const userId = auth.user?.id
    if (!keepOnDevice || queue === null || userId === undefined) return
    if (state.dirty) {
      keptOnDevice.value = saveMeasureDraft(userId, queue.lastSaved, queue.draft)
      if (state.status === 'failed')
        waitingForNetwork.value = classifyError(state.error) === 'network'
      return
    }
    removeMeasureDraft(userId, queue.draft.id)
    keptOnDevice.value = false
    waitingForNetwork.value = false
    // Ekrandan çıkıldıktan sonra tamamlanan yazma: iş sayfası güncel hâli görsün.
    if (finished) void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
  }

  function onQueueChange(state: WriteQueueState): void {
    queueState.value = state
    draft.value = queue?.draft ?? draft.value
    syncDevice(state)
    // Sunucu "başkası düzenliyor" dediyse tutuş yitirilmiştir (tabletin devralması).
    if (state.status === 'failed' && classifyError(state.error) === 'edit_held') loseHold()
    if (!state.dirty && missedServerData) {
      missedServerData = false
      void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    }
  }

  /** İş başkasına geçti: salt okunur olur ve söylenir. */
  function loseHold(): void {
    if (phase.value === 'readonly') return
    lost.value = true
    phase.value = 'readonly'
  }

  /**
   * Başka cihazdan (ya da başka birinden) gelen değişiklikleri ekrana alır; yazılmamış değişiklik varken dokunmaz.
   * Son yazmamızdan ÖNCE istenmiş veri eskidir, alınmaz: yeni yazılan ölçüyü geri çevirirdi.
   */
  function followServer(): void {
    if (finished || phase.value === 'starting' || phase.value === 'notfound') return
    const server = companyData.data.value?.orders.find((o) => o.id === toValue(orderId))
    if (!server) return
    const closed = server.lockedAt !== null || server.cancelledAt !== null
    if (phase.value === 'locked' || phase.value === 'blocked') {
      draft.value = server
      if (phase.value === 'locked' && !closed && options.openReadOnly === undefined) {
        phase.value = 'starting'
        void start()
      }
      return
    }
    if (queue === null) return
    if (queue.state().dirty) {
      missedServerData = true
      return
    }
    if (companyPullStartedAt() <= lastWriteAt) {
      void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      return
    }
    if (closed) {
      draft.value = server
      lost.value = false
      phase.value = 'locked'
      return
    }
    if (orderChangeRows(queue.draft, server).length === 0) return
    // Dışarıdan değişen odanın geri al adımları o değişikliği silerdi; yalnız onlar atılır.
    const before = new Map(queue.draft.rooms.map((room) => [room.id, JSON.stringify(room)]))
    for (const room of server.rooms)
      if (before.get(room.id) !== JSON.stringify(room)) forgetRoom(room.id)
    queue = createWriteQueue(server, write, onQueueChange)
    draft.value = server
    queueState.value = queue.state()
  }
  watch(companyData.dataUpdatedAt, followServer)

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
    // Uzun aradan sonra dönüldü: düşen tutuş beklemeden, sessizce yeniden alınır.
    if (
      phase.value === 'editing' &&
      navigator.onLine &&
      holdLapsedLocally(lastActivityAt, lastRefreshAt)
    )
      void reacquire()
  }

  /** Tutuşu tazeler ya da düştüyse yeniden alır. İş başkasındaysa salt okunur olur; ağ hatasında düzenleme sürer, sonraki turda denenir. */
  async function reacquire(): Promise<boolean> {
    if (reacquiring) return false
    reacquiring = true
    try {
      const outcome = await claim()
      if (outcome === 'other') {
        loseHold()
        return false
      }
      const lapsed = holdLapsedLocally(Date.now(), lastRefreshAt)
      lastRefreshAt = Date.now()
      // Uzun arada başka cihazdan değişmiş, `none` ise tamamlanmış olabilir.
      if (lapsed || outcome === 'none')
        void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      return outcome === 'mine'
    } catch {
      return false
    } finally {
      reacquiring = false
    }
  }

  function begin(order: Order): void {
    queue = createWriteQueue(order, write, onQueueChange)
    draft.value = order
    historyByRoom.value = {}
    queueState.value = queue.state()
    lost.value = false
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

  /** Önceki oturumdan cihazda kalan değişiklikleri yazar, sonra güncel hâlden başlar; yazılamazsa onlarla devam eder. */
  async function beginFromDevice(order: Order): Promise<void> {
    const userId = auth.user?.id
    const kept =
      keepOnDevice && userId !== undefined ? readMeasureDraft(userId, toValue(orderId)) : null
    if (kept === null || userId === undefined) return begin(order)
    // Çevrimdışıyken sorgu bağlantıyı bekler; eldeki veriyle devam edilir.
    if (navigator.onLine) await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    const server = companyData.data.value?.orders.find((o) => o.id === order.id) ?? order
    if (draftConflicts(kept.base, kept.draft, server)) {
      const keepMine = (await options.resolveConflict?.()) ?? true
      if (!keepMine) {
        removeMeasureDraft(userId, order.id)
        return begin(server)
      }
    }
    queue = createWriteQueue(kept.base, write, onQueueChange)
    queue.edit(kept.draft)
    if (await queue.flush()) {
      removeMeasureDraft(userId, order.id)
      await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      return begin(companyData.data.value?.orders.find((o) => o.id === order.id) ?? kept.draft)
    }
    draft.value = queue.draft
    historyByRoom.value = {}
    // Tutuş başkasındaysa `onQueueChange` salt okunura geçirdi.
    if (phase.value === 'starting') phase.value = 'editing'
  }

  /** İş sayfası tutuşu başkasında gördüyse: tutuş istemeden önce yalnız durumu okunur. */
  async function heldElsewhere(id: string): Promise<boolean> {
    const known = queryClient.getQueryData<EditHoldHolder | null>(['order-edit-hold', id])
    if (!known || known.clientId === getPanelClientId()) return false
    try {
      const holder = await api.editHold.status(id)
      queryClient.setQueryData(['order-edit-hold', id], holder)
      if (holdOutcome(holder, getPanelClientId()) !== 'other') return false
      blockedBy.value = holder?.fullName ?? null
      return true
    } catch {
      return false // okunamadı: olağan yol (tutuş isteği) karar verir
    }
  }

  async function start(): Promise<void> {
    const order = companyData.data.value?.orders.find((o) => o.id === toValue(orderId))
    if (!order) {
      phase.value = 'notfound'
      return
    }
    if (order.lockedAt !== null || order.cancelledAt !== null) {
      draft.value = order
      phase.value = 'locked'
      return
    }
    if (auth.usage?.status === 'read_only' || options.openReadOnly?.(order) === true) {
      // Süresi dolmuş hesap ya da salt okunur açılış: ölçüler görülür, tutuş istenmez.
      draft.value = order
      phase.value = 'blocked'
      return
    }
    if (options.openReadOnly && (await heldElsewhere(order.id))) {
      draft.value = order
      phase.value = 'blocked'
      return
    }
    try {
      const outcome = await claim()
      if (outcome === 'other') {
        draft.value = order
        phase.value = 'blocked'
        return
      }
      if (outcome === 'none') {
        // Tutuş verilmedi ve kimsede değil (sunucu tutuşsuz yazımı kabul eder ama panel düzenlemesi tutuşsuz açılmaz).
        throw new ApiError('write_rejected')
      }
    } catch (error) {
      if (keepOnDevice && classifyError(error) === 'network') {
        // Bağlantı yok: tutuş sonra alınır (`tick`); başkasındaysa sunucu yazmayı reddeder, yazılanlar cihazda durur.
        lastRefreshAt = 0
        lastActivityAt = null
        await beginFromDevice(order)
        return
      }
      startError.value = error
      draft.value = order
      phase.value = 'blocked'
      return
    }
    lastRefreshAt = Date.now()
    lastActivityAt = null
    await beginFromDevice(order)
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
        // Kimsede değil ama verilmedi: iş tamamlanmıştır, güncel veri ekranı günceller.
        if (outcome === 'none') await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
        return false
      }
      lastRefreshAt = Date.now()
      phase.value = 'editing'
      lost.value = false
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
      // Hareketsiz ekran tutuşu geri almaz (işi başkasına kapatmasın); dönünce `markActive` alır.
      const active = lastActivityAt !== null && lastActivityAt > lastRefreshAt
      if ((active || waitingForNetwork.value) && !(await reacquire())) return
    }
    if (waitingForNetwork.value && queueState.value.status === 'failed') void queue?.retry()
    try {
      // Tablet devralmışsa bunu yazma reddini beklemeden, dakikada bir hafif durum okumasıyla öğren.
      if (now - lastStatusAt >= STATUS_CHECK_MS) {
        lastStatusAt = now
        const holder = await api.editHold.status(toValue(orderId))
        const seen = holdOutcome(holder, getPanelClientId())
        if (seen === 'other') {
          loseHold()
          return
        }
      }
      if (shouldRefreshHold({ now, lastRefreshAt, lastActivityAt })) await reacquire()
    } catch {
      // Durum okunamadı: bir sonraki turda yeniden bakılır.
    }
  }
  const timer = useIntervalFn(() => void tick(), HOLD_CHECK_MS)
  if (keepOnDevice) {
    useEventListener(window, 'online', () => void tick())
    useEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible') void tick()
    })
  }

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
    finished = true
    const wasEditing = phase.value === 'editing'
    if (keepOnDevice) {
      // Bağlantı yokken istekler bekler; çıkış onları beklemez.
      const holdKey = ['order-edit-hold', toValue(orderId)]
      if (wasEditing) queryClient.setQueryData(holdKey, null)
      const released = wasEditing ? api.editHold.release(toValue(orderId)) : Promise.resolve()
      void released
        .catch(() => undefined)
        .then(() => queryClient.invalidateQueries({ queryKey: holdKey }))
      void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      return
    }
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
    if (dirty.value && !keptOnDevice.value) {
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
    waitingForNetwork,
    keptOnDevice,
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
