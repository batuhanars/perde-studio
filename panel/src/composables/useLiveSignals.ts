import { useQueryClient } from '@tanstack/vue-query'
import {
  createResubscribeGate,
  createSignalBatcher,
  type LiveBatch,
  type LiveSignal,
} from '@shared/sync/liveSignal'
import { api } from '@/lib/api'
import { getPanelClientId } from '@/lib/clientId'
import { NOTIFICATIONS_KEY } from '@/composables/useNotifications'
import {
  ADMIN_SUPPORT_COUNT_KEY,
  ADMIN_SUPPORT_LIST_KEY,
  ADMIN_SUPPORT_THREADS_KEY,
  SUPPORT_LIST_KEY,
  SUPPORT_THREADS_KEY,
} from '@/composables/useSupport'

/** Bu oturumda siparişe gelen son yabancı veri sinyalinin saati (ms). Yalnız bellekte; sinyal gelmediyse kayıt yok. */
const lastChangeAtByOrder = ref<Record<string, number>>({})

/** "Son değişiklik" saati: sipariş için bu oturumda veri sinyali alınmadıysa `null` (uydurma saat gösterilmez). */
export function lastChangeAt(orderId: string): number | null {
  return lastChangeAtByOrder.value[orderId] ?? null
}

function recordChange(signal: LiveSignal): void {
  // Tutuş sinyali (tabletin siparişi açması vb.) siparişin değiştiği anlamına gelmez.
  if (signal.kind !== 'data' || signal.orderIds.length === 0) return
  const at = Date.now()
  const next = { ...lastChangeAtByOrder.value }
  for (const id of signal.orderIds) next[id] = at
  lastChangeAtByOrder.value = next
}

/**
 * Canlı izleme (Web canlı B1 §3): oturum açık yerleşimde BİR KEZ kurulur. Firmanın kanalına abone olur; sinyalde
 * 1 sn toplayıp firma verisini ve ilgili siparişlerin tutuş durumunu yeniden çeker. Kendi yazımımızın sinyali yok
 * sayılır. Kopma sonrası geri gelince bir kez tam yenileme yapar. Mevcut periyodik yenilemeler yedek olarak kalır.
 */
export function useLiveSignals(): void {
  const auth = useAuthStore()
  const queryClient = useQueryClient()
  const companyId = computed(() => auth.status?.companyId ?? null)

  let stop: (() => void) | null = null

  function teardown(): void {
    stop?.()
    stop = null
  }

  function refetchAll(): void {
    void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    void queryClient.invalidateQueries({ queryKey: ['order-edit-hold'] })
    void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
    void queryClient.invalidateQueries({ queryKey: SUPPORT_LIST_KEY })
    void queryClient.invalidateQueries({ queryKey: SUPPORT_THREADS_KEY })
  }

  function applyBatch(batch: LiveBatch): void {
    // Destek cevabı da bildirimle gelir: liste ve açık talep yenilenir.
    if (batch.refetchNotices) {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
      void queryClient.invalidateQueries({ queryKey: SUPPORT_LIST_KEY })
      void queryClient.invalidateQueries({ queryKey: SUPPORT_THREADS_KEY })
    }
    if (batch.refetchData) void queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
    if (batch.holdAll) {
      void queryClient.invalidateQueries({ queryKey: ['order-edit-hold'] })
      return
    }
    for (const id of batch.holdOrderIds)
      void queryClient.invalidateQueries({ queryKey: ['order-edit-hold', id] })
  }

  watch(
    companyId,
    (id) => {
      teardown()
      if (id === null) return
      const batcher = createSignalBatcher({
        ownClientId: getPanelClientId,
        onFlush: applyBatch,
        onReceive: recordChange,
      })
      const unsubscribe = api.live.subscribe(id, {
        onSignal: batcher.push,
        onStatus: createResubscribeGate(refetchAll),
      })
      stop = () => {
        unsubscribe()
        batcher.dispose()
      }
    },
    { immediate: true },
  )

  onScopeDispose(teardown)
}

/** Art arda gelen destek sinyalleri tek yenilemeye iner. */
const ADMIN_BATCH_MS = 1000

/**
 * Yönetici destek sinyali (DR): oturum açık yerleşimde BİR KEZ kurulur, yalnız sistem yöneticisinde. Bekleyen
 * sayısı, talep listesi ve açık talep yenilenir. Kanal reddedilirse var olan yenilemeler sürer.
 */
export function useAdminLiveSignals(): void {
  const auth = useAuthStore()
  const queryClient = useQueryClient()

  let stop: (() => void) | null = null

  function teardown(): void {
    stop?.()
    stop = null
  }

  function refetch(): void {
    void queryClient.invalidateQueries({ queryKey: ADMIN_SUPPORT_COUNT_KEY })
    void queryClient.invalidateQueries({ queryKey: ADMIN_SUPPORT_LIST_KEY })
    void queryClient.invalidateQueries({ queryKey: ADMIN_SUPPORT_THREADS_KEY })
  }

  watch(
    () => auth.isSystemAdmin,
    (isAdmin) => {
      teardown()
      if (!isAdmin) return
      let timer: ReturnType<typeof setTimeout> | null = null
      const unsubscribe = api.live.subscribeAdmin({
        onSignal: () => {
          timer ??= setTimeout(() => {
            timer = null
            refetch()
          }, ADMIN_BATCH_MS)
        },
        onStatus: createResubscribeGate(refetch),
      })
      stop = () => {
        unsubscribe()
        if (timer !== null) clearTimeout(timer)
      }
    },
    { immediate: true },
  )

  onScopeDispose(teardown)
}
