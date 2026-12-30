import { useQueryClient } from '@tanstack/vue-query'
import { isOrderLockedOrCancelled, type Order } from '@shared/domain/order'
import { orderChangeRows } from '@shared/sync/orderRowsDiff'
import { draftConflicts } from '@shared/sync/draftConflict'
import { buildPushPayloadFromRows } from '@shared/sync/pushPayload'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { useCancelledGuard } from '@/composables/useCancelledGuard'
import { api } from '@/lib/api'
import { ApiError, classifyError } from '@/lib/errors'
import {
  measureDraftOrderIds,
  measureDraftsVersion,
  readMeasureDraft,
  removeMeasureDraft,
} from '@/lib/measureDrafts'
import { notifySuccess } from '@/lib/notify'

const RETRY_MS = 30_000

/** Gönderilemeyen ölçünün nedeni (sipariş başına; `'conflict'`: başka yerden de değişmiş, ölçü ekranında sorulur); ağ hatası neden sayılmaz, bağlantı beklenir. */
const reasons = ref<Record<string, unknown>>({})

/** Telefonda bekleyen ölçüler: hangi siparişler, neden gitmedi, vazgeç. */
export function usePendingMeasures() {
  const auth = useAuthStore()
  const orderIds = computed(() => {
    void measureDraftsVersion.value
    return auth.user ? measureDraftOrderIds(auth.user.id) : []
  })
  const { confirm } = useConfirm()
  const { t } = useI18n()
  const { writeErrorText } = useWriteError()
  /** Bekleyen ölçünün durumu, kullanıcıya. */
  function describe(orderId: string, order: Order | undefined): string {
    const reason = reasons.value[orderId]
    if (reason === undefined) return t('light.measure.pending.waiting')
    if (reason === 'conflict') return t('light.measure.pending.conflict')
    if (classifyError(reason) === 'write_rejected' && order && isOrderLockedOrCancelled(order))
      return t('light.measure.pending.locked')
    return `${t('light.measure.pending.failed')} ${writeErrorText(reason)}`
  }
  /** Bekleyen ölçüyü onayla siler. */
  async function drop(orderId: string): Promise<void> {
    const ok = await confirm({
      title: t('light.measure.pending.dropTitle'),
      description: t('light.measure.pending.dropDescription'),
      confirmLabel: t('light.measure.pending.drop'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
    })
    if (ok && auth.user) removeMeasureDraft(auth.user.id, orderId)
  }
  /** Çıkış Yap telefondaki bekleyen ölçüleri siler; varsa önce sorulur. */
  async function confirmSignOut(): Promise<boolean> {
    if (orderIds.value.length === 0) return true
    return confirm({
      title: t('light.measure.pending.signOutTitle'),
      description: t('light.measure.pending.signOutDescription'),
      confirmLabel: t('light.measure.pending.signOut'),
      cancelLabel: t('records.measureEdit.structure.cancel'),
      variant: 'destructive',
    })
  }
  return { orderIds, reasons, describe, drop, confirmSignOut }
}

/**
 * Bekleyen ölçüleri ölçü ekranı kapalıyken gönderir (sade yerleşimde bir kez kurulur): açılışta, bağlantı gelince, uygulamaya
 * dönünce ve aralıkla. Ölçü ekranı açıkken kendi kuyruğu yazar, buradan dokunulmaz.
 */
export function usePendingMeasureSender(): void {
  const auth = useAuthStore()
  const route = useRoute()
  const queryClient = useQueryClient()
  const companyData = useCompanyData()
  const assertNotCancelled = useCancelledGuard()
  const { orderIds } = usePendingMeasures()
  const { t } = useI18n()
  let sending = false

  async function send(userId: string, orderId: string): Promise<void> {
    const pending = readMeasureDraft(userId, orderId)
    if (pending === null) return
    const rows = orderChangeRows(pending.base, pending.draft)
    if (rows.length > 0) {
      await companyData.refetch({ throwOnError: true })
      const order = companyData.data.value?.orders.find((o) => o.id === orderId)
      if (order === undefined) throw new ApiError('not_found')
      if (order.lockedAt !== null) throw new ApiError('write_rejected', 'locked')
      assertNotCancelled(rows)
      if (draftConflicts(pending.base, pending.draft, order)) {
        reasons.value = { ...reasons.value, [orderId]: 'conflict' }
        return
      }
      const claimed = await api.editHold.claim(orderId, false)
      if (!claimed.heldByMe) throw new ApiError('edit_held', claimed.holder?.fullName)
      const built = buildPushPayloadFromRows(rows)
      if (!built.ok) throw new ApiError('write_rejected', built.detail)
      await api.companyData.push(built.payload)
      void api.editHold.release(orderId).catch(() => undefined)
      await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      notifySuccess(t('light.measure.pending.sent'))
    }
    // Gönderirken ölçü ekranı yeni bir şey yazdıysa o kayıt durur.
    if (readMeasureDraft(userId, orderId)?.savedAt === pending.savedAt)
      removeMeasureDraft(userId, orderId)
  }

  async function sendAll(): Promise<void> {
    const userId = auth.user?.id
    if (sending || !userId || !navigator.onLine || companyData.data.value === undefined) return
    sending = true
    try {
      for (const orderId of orderIds.value) {
        if (route.name === 'order-measure' && route.params.id === orderId) continue
        try {
          reasons.value = Object.fromEntries(
            Object.entries(reasons.value).filter(([id]) => id !== orderId),
          )
          await send(userId, orderId)
        } catch (error) {
          if (classifyError(error) === 'network') return
          reasons.value = { ...reasons.value, [orderId]: error }
        }
      }
    } finally {
      sending = false
    }
  }

  watch(
    () => [companyData.data.value !== undefined, route.name, orderIds.value.length],
    () => void sendAll(),
    { immediate: true },
  )
  useEventListener(window, 'online', () => void sendAll())
  useEventListener(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') void sendAll()
  })
  useIntervalFn(() => void sendAll(), RETRY_MS)
}
