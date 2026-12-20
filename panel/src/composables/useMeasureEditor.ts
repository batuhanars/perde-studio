import { useQueryClient } from '@tanstack/vue-query'
import {
  holdLapsedLocally,
  holdLostText,
  holdOutcome,
  shouldRefreshHold,
  type HoldOutcome,
} from '@shared/domain/editSession'
import {
  backupOffer,
  roomChangedWhileAway,
  roomSignature,
  type EditBackup,
} from '@shared/domain/editBackup'
import {
  clearRoomHistory,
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
import { dirtyRoomIds, withRoom, withRoomFromDraft } from '@shared/sync/roomSave'
import { buildPushPayloadFromRows, type LocalRowEntry } from '@shared/sync/pushPayload'
import { createWriteQueue, type WriteQueue, type WriteQueueState } from '@shared/sync/writeQueue'
import { api } from '@/lib/api'
import { classifyError, ApiError } from '@/lib/errors'
import { getPanelClientId } from '@/lib/clientId'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { readEditBackup, removeEditBackup, writeEditBackup } from '@/lib/editBackupStorage'

/** Tutuşun yenileme/düşme kontrolü bu aralıkla bakılır (kural `shared/domain/editSession.ts`te). */
const HOLD_CHECK_MS = 20_000
/** Başkasının devralıp devralmadığına bu aralıkla bakılır. */
const STATUS_CHECK_MS = 60_000
/** Kirli taslak, son düzenlemeden bu kadar sonra tarayıcı yedeğine yazılır (her tuşta değil). */
const BACKUP_DELAY_MS = 1000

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

/** Ekran açılışında bulunan tarayıcı yedeği (şerit). `gone`: oda sunucuda silinmiş, yalnız Sil sunulur. */
export interface BackupOfferInfo {
  backup: EditBackup
  kind: 'restorable' | 'gone'
  /** Oda yedekten sonra başka yerde de değişmiş. */
  serverChanged: boolean
}

/** Tutuş dönüşünde sunucudaki oda taslaktan sonra değişmiş: kullanıcı karar verir. */
export interface HoldConflict {
  roomId: string
  roomName: string
}

export type ConflictChoice = 'overwrite' | 'take' | 'cancel'

/** Ekran, seçili pencereyi geri al kaydına yazdırmak ve geri yüklemede seçimi döndürmek için bağlanır. */
export interface SelectionBinding {
  selectedWindowId: () => string | null
  restore: (roomId: string, selectedWindowId: string | null) => void
}

/**
 * Panel ölçü düzenleyicisinin oturumu (Web D4a3, D7b): tutuşu alır, taslağı tutar, tutuşu etkinlik varken tazeler, yitirince
 * salt okunura geçer. **Açık Kaydet modeli, oda bazlı** (D7): düzenleme yalnız taslağa girer (`autoWrite: false`), Kaydet
 * seçili odanın farkını yazar, geri al/ileri al oda başınadır, kirli taslak tarayıcı yedeğine yazılır. Oda listesi
 * işleri (`commitNow`) hemen kaydedilir, geri al'a girmez. Kurallar shared'da (saf, jest'li); burası Vue ve ağ yapıştırıcısıdır.
 */
export function useMeasureEditor(orderId: MaybeRefOrGetter<string>) {
  const queryClient = useQueryClient()
  const companyData = useCompanyData()
  const authStore = useAuthStore()

  const phase = ref<EditorPhase>('starting')
  const draft = shallowRef<Order | null>(null)
  const savedOrder = shallowRef<Order | null>(null)
  const historyByRoom = shallowRef<HistoryByRoom>({})
  const queueState = ref<WriteQueueState>({ status: 'idle', dirty: false, error: null })
  const lost = ref<HoldOutcome | null>(null)
  const blockedBy = ref<string | null>(null)
  const startError = ref<unknown>(null)
  const resuming = ref(false)
  const backupOfferInfo = ref<BackupOfferInfo | null>(null)
  const conflict = ref<HoldConflict | null>(null)
  /** Her başarılı kayıtta artar; ekran "Kaydedildi" onayını buna bakarak gösterir. */
  const savedTick = ref(0)

  let queue: WriteQueue | null = null
  let lastRefreshAt = 0
  let lastActivityAt: number | null = null
  let lastStatusAt = Date.now()
  let backupTimer: ReturnType<typeof setTimeout> | null = null
  let freshForConflict: Order | null = null
  let retryAction: (() => Promise<boolean>) | null = null
  let binding: SelectionBinding | null = null

  const readOnly = computed(() => phase.value !== 'editing')
  /** Taslakta kaydedilmemiş değişikliği olan oda (aynı anda en fazla bir tane; D7 §1a). */
  const dirtyRoomId = computed<string | null>(() =>
    draft.value && savedOrder.value
      ? (dirtyRoomIds(savedOrder.value, draft.value)[0] ?? null)
      : null,
  )
  const dirty = computed(() => dirtyRoomId.value !== null)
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
    const built = buildPushPayloadFromRows(rows)
    if (!built.ok) return Promise.reject(new ApiError('write_rejected', built.detail))
    return api.companyData.push(built.payload)
  }

  function onQueueChange(state: WriteQueueState): void {
    queueState.value = state
    draft.value = queue?.draft ?? draft.value
    savedOrder.value = queue?.lastSaved ?? savedOrder.value
    // Sunucu "başkası düzenliyor" dediyse tutuş yitirilmiştir (tabletin devralması).
    if (state.status === 'failed' && classifyError(state.error) === 'edit_held') loseHold('other')
  }

  function loseHold(outcome: HoldOutcome): void {
    if (outcome === 'mine' || phase.value === 'readonly') return
    lost.value = outcome
    phase.value = 'readonly'
    // Bekleyen yedek yazımı tamamlanır; sonrası salt okunurda yazılmaz (D7 §1e, §1f).
    if (backupTimer !== null) writeBackupNow()
  }

  // --- Tarayıcı yedeği (D7 §1e) ---

  function backupIds(): { userId: string; companyId: string } | null {
    const userId = authStore.user?.id
    const companyId = authStore.status?.companyId
    return userId && companyId ? { userId, companyId } : null
  }

  function cancelBackupTimer(): void {
    if (backupTimer !== null) clearTimeout(backupTimer)
    backupTimer = null
  }

  function writeBackupNow(): void {
    cancelBackupTimer()
    const ids = backupIds()
    const roomId = dirtyRoomId.value
    // Yedek şeridi çözülmemişken yeni yedek eskisinin üstüne yazılmaz.
    if (!ids || roomId === null || backupOfferInfo.value !== null) return
    const room = draft.value?.rooms.find((r) => r.id === roomId)
    const base = savedOrder.value?.rooms.find((r) => r.id === roomId)
    if (!room || !base) return
    writeEditBackup({
      ...ids,
      orderId: toValue(orderId),
      roomId,
      baseSignature: roomSignature(base),
      room,
      savedAt: Date.now(),
    })
  }

  function scheduleBackup(): void {
    if (phase.value !== 'editing') return
    cancelBackupTimer()
    backupTimer = setTimeout(writeBackupNow, BACKUP_DELAY_MS)
  }

  /** Yedek şeridi çözülmemişken diskteki yedek (şeridin konusu) başka yoldan silinmez. */
  function removeBackup(): void {
    cancelBackupTimer()
    if (backupOfferInfo.value !== null) return
    const ids = backupIds()
    if (ids) removeEditBackup(ids.userId, ids.companyId, toValue(orderId))
  }

  // Taslak temizlenince (kaydet, kaydetmeden geç, geri alarak eski hâle dön) yedek silinir.
  watch(dirtyRoomId, (now, before) => {
    if (now === null && before !== null) removeBackup()
  })

  function checkBackupOffer(order: Order): void {
    backupOfferInfo.value = null
    const ids = backupIds()
    if (!ids) return
    const backup = readEditBackup(ids.userId, ids.companyId, toValue(orderId))
    if (backup === null) return
    const offer = backupOffer(backup, order)
    if (offer.kind === 'identical') {
      removeBackup()
      return
    }
    backupOfferInfo.value = {
      backup,
      kind: offer.kind,
      serverChanged: offer.kind === 'restorable' && offer.serverChanged,
    }
  }

  /** Geri Yükle: yedekteki oda taslağa girer (kirli, geçmiş boş). Dönen değer seçilecek oda kimliği. */
  function restoreBackup(): string | null {
    const info = backupOfferInfo.value
    if (queue === null || phase.value !== 'editing' || info === null || info.kind !== 'restorable')
      return null
    const roomId = info.backup.roomId
    backupOfferInfo.value = null
    historyByRoom.value = clearRoomHistory(historyByRoom.value, roomId)
    queue.edit(withRoom(queue.draft, info.backup.room))
    draft.value = queue.draft
    writeBackupNow()
    return roomId
  }

  function discardBackup(): void {
    backupOfferInfo.value = null
    removeBackup()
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
   * Düzenleme: yalnız taslağa uygulanır (ağa gitmez), değişen odanın geçmişine tek adım yazılır. Salt okunurken yok sayılır.
   */
  function edit(change: (order: Order) => Order): void {
    if (queue === null || phase.value !== 'editing') return
    markActive()
    const before = queue.draft
    const after = change(before)
    if (after === before) return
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
    queue.edit(after)
    draft.value = queue.draft
    scheduleBackup()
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
    queue.edit(withRoom(queue.draft, result.restore.room))
    draft.value = queue.draft
    binding?.restore(roomId, result.restore.selectedWindowId)
    scheduleBackup()
  }
  const undo = (roomId: string | null) => stepHistory(roomId, 'undo')
  const redo = (roomId: string | null) => stepHistory(roomId, 'redo')
  const canUndo = (roomId: string | null) =>
    phase.value === 'editing' && historyCanUndo(historyByRoom.value, roomId)
  const canRedo = (roomId: string | null) =>
    phase.value === 'editing' && historyCanRedo(historyByRoom.value, roomId)

  // --- Kaydet / Kaydetmeden Geç / oda listesi işleri ---

  /** Kaydet: yalnız bu odanın farkı yazılır. Başarıda o odanın geçmişi silinir, yedek silinir. */
  async function saveRoom(roomId: string): Promise<boolean> {
    if (queue === null || phase.value !== 'editing') return false
    markActive()
    cancelBackupTimer()
    const target = withRoomFromDraft(queue.lastSaved, queue.draft, roomId)
    retryAction = () => saveRoom(roomId)
    const ok = await queue.save(target)
    if (!ok) return false
    retryAction = null
    // Kayıt sürerken oda yeniden düzenlendiyse geçmiş ve kirli durum korunur.
    const stillSame =
      queue.draft.rooms.find((r) => r.id === roomId) === target.rooms.find((r) => r.id === roomId)
    if (stillSame) historyByRoom.value = clearRoomHistory(historyByRoom.value, roomId)
    savedTick.value += 1
    return true
  }

  /** Kaydetmeden Geç: odanın taslağı atılır (sunucudaki hâline döner), geçmişi ve yedeği silinir. */
  function discardRoom(roomId: string): void {
    if (queue === null) return
    historyByRoom.value = clearRoomHistory(historyByRoom.value, roomId)
    queue.edit(withRoomFromDraft(queue.draft, queue.lastSaved, roomId))
    draft.value = queue.draft
    cancelBackupTimer()
    removeBackup()
  }

  /**
   * Oda listesi işi (ekle / sil / ad): `change` önce kaydedilmiş hâle uygulanıp yalnız o fark HEMEN yazılır, başarıda taslağa
   * da uygulanır (taslaktaki kaydedilmemiş düzenleme korunur). Geri al'a girmez. `change` iki kez çağrılır: deterministik olmalı.
   */
  async function commitNow(change: (order: Order) => Order): Promise<boolean> {
    if (queue === null || phase.value !== 'editing') return false
    markActive()
    retryAction = () => commitNow(change)
    const ok = await queue.commit(change)
    if (ok) {
      retryAction = null
      savedTick.value += 1
    }
    return ok
  }

  /** Silinen odanın geçmişi ve yedeği atılır. */
  function forgetRoom(roomId: string): void {
    historyByRoom.value = clearRoomHistory(historyByRoom.value, roomId)
  }

  /** Ad değişince geçmiş kayıtları da yeni adı taşır; geri al kaydedilmiş adı eski hâline döndürmesin. */
  function carryRoomChange(roomId: string, change: (room: Room) => Room): void {
    historyByRoom.value = mapHistoryRooms(historyByRoom.value, roomId, change)
  }

  function markActive(): void {
    lastActivityAt = Date.now()
  }

  function begin(order: Order): void {
    queue = createWriteQueue(order, write, onQueueChange, { autoWrite: false })
    draft.value = order
    savedOrder.value = order
    historyByRoom.value = {}
    queueState.value = queue.state()
    lost.value = null
    phase.value = 'editing'
    checkBackupOffer(order)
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
    if (order.lockedAt !== null) {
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

  async function freshOrder(): Promise<Order | undefined> {
    await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    return companyData.data.value?.orders.find((o) => o.id === toValue(orderId))
  }

  function continueEditing(): void {
    lastRefreshAt = Date.now()
    phase.value = 'editing'
    lost.value = null
  }

  /**
   * Düzenlemeye Devam Et: tutuşu yeniden al; başkasındaysa olduğu gibi kalır. Kirli oda varsa sunucudaki oda taslağın
   * dayandığı hâlle karşılaştırılır (D7 §1f): değişmemişse sürer, değişmişse `conflict` ile kullanıcıya sorulur.
   */
  async function resume(): Promise<boolean> {
    if (phase.value !== 'readonly' || resuming.value) return false
    resuming.value = true
    try {
      const outcome = await claim()
      if (outcome !== 'mine') {
        lost.value = outcome === 'other' ? 'other' : 'lapsed'
        return false
      }
      const fresh = await freshOrder()
      const roomId = dirtyRoomId.value
      if (queue === null || fresh === undefined || roomId === null) {
        // Temiz: sunucudaki güncel hâle geç (başkası düzenlemiş olabilir).
        if (fresh) begin(fresh)
        continueEditing()
        return true
      }
      const savedRoom = queue.lastSaved.rooms.find((r) => r.id === roomId)
      const draftRoom = queue.draft.rooms.find((r) => r.id === roomId)
      const state = savedRoom ? roomChangedWhileAway(savedRoom, fresh) : 'changed'
      if (state === 'unchanged' && draftRoom) {
        // Diğer odalar tazelenir, taslak oda kalır.
        queue.reset(fresh, withRoom(fresh, draftRoom))
        continueEditing()
        return true
      }
      freshForConflict = fresh
      conflict.value = { roomId, roomName: draftRoom?.name ?? savedRoom?.name ?? '' }
      return false
    } catch {
      return false
    } finally {
      resuming.value = false
    }
  }

  /** "Bu oda siz yokken başka bir cihazda değişti" penceresi kararı. */
  async function resolveConflict(choice: ConflictChoice): Promise<boolean> {
    const info = conflict.value
    const fresh = freshForConflict
    conflict.value = null
    freshForConflict = null
    if (info === null || fresh === null || queue === null) return false
    if (choice === 'cancel') {
      // Tutuş alınmıştı; salt okunurda kalınacağı için bırakılır (en iyi çaba).
      await api.editHold.release(toValue(orderId)).catch(() => undefined)
      return false
    }
    const draftRoom = queue.draft.rooms.find((r) => r.id === info.roomId)
    if (choice === 'overwrite' && draftRoom) {
      queue.reset(fresh, withRoom(fresh, draftRoom))
      continueEditing()
      return saveRoom(info.roomId)
    }
    // Değişiklikleri Al: taslak önce yedeğe yazılır, sonra sunucudaki yüklenir.
    cancelBackupTimer()
    backupOfferInfo.value = null
    writeBackupNow()
    queue.reset(fresh)
    draft.value = fresh
    savedOrder.value = fresh
    historyByRoom.value = clearRoomHistory(historyByRoom.value, info.roomId)
    continueEditing()
    checkBackupOffer(fresh)
    return true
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

  /** Son başarısız kaydı (Kaydet ya da oda listesi işi) yeniden dener. */
  async function retry(): Promise<boolean> {
    if (retryAction === null) return false
    return retryAction()
  }

  /** Düzenlemeyi Bitir / sayfadan çıkış: tutuşu bırak, veriyi tazele. */
  async function finish(): Promise<void> {
    timer.pause()
    cancelBackupTimer()
    const wasEditing = phase.value === 'editing'
    if (wasEditing) await api.editHold.release(toValue(orderId)).catch(() => undefined)
    queryClient.setQueryData(['order-edit-hold', toValue(orderId)], null)
    await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    void queryClient.invalidateQueries({ queryKey: ['order-edit-hold', toValue(orderId)] })
  }

  // Sekme kapanırken en iyi çaba bırakma; tutuş zaten 30 dk'da düşer. Bekleyen yedek de yazılır.
  useEventListener(window, 'pagehide', () => {
    if (backupTimer !== null) writeBackupNow()
    if (phase.value === 'editing')
      void api.editHold.release(toValue(orderId)).catch(() => undefined)
  })
  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (dirty.value) {
      event.preventDefault()
      event.returnValue = ''
    }
  })
  onBeforeUnmount(() => {
    stopWatch()
    cancelBackupTimer()
  })

  return {
    phase,
    draft,
    readOnly,
    dirty,
    dirtyRoomId,
    status: computed(() => queueState.value.status),
    saveError,
    lostText,
    blockedBy,
    startError,
    resuming,
    savedTick,
    backupOffer: backupOfferInfo,
    conflict,
    bindSelection,
    edit,
    undo,
    redo,
    canUndo,
    canRedo,
    saveRoom,
    discardRoom,
    commitNow,
    forgetRoom,
    carryRoomChange,
    restoreBackup,
    discardBackup,
    markActive,
    retry,
    resume,
    resolveConflict,
    finish,
    companyData,
  }
}
