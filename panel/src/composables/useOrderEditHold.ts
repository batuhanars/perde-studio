import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { elapsedText, holdLine, type EditHoldHolder } from '@shared/domain/editHold'
import dayjs from 'dayjs'
import { lastChangeAt } from '@/composables/useLiveSignals'
import { api } from '@/lib/api'
import { ApiError } from '@/lib/errors'
import { getPanelClientId } from '@/lib/clientId'

/** Durum yenileme: tablet ya da başka sekme tutuşu değiştirirse satır güncellensin. */
const STATUS_REFETCH_MS = 60_000
/** Panelin tutuşu sayfa açıkken tazelenir (web tutuşu 30 dk'da düşer; sahibi kararı 2). */
const REFRESH_HOLD_MS = 10 * 60_000
/** "3 gündür" gibi süre metni için saat atışı. */
const CLOCK_TICK_MS = 30_000

/**
 * Siparişin düzenleme tutuşu (Web D1 §3b): kimde olduğu, "Düzenlemeyi Devral" (yalnız yönetici), "Bırak".
 * Panelin tutuşu varken sayfa açıkken her 10 dakikada tazelenir; sayfadan çıkınca bırakılır (çıkışta en iyi çaba,
 * zaten 30 dk sonra düşer). Bu turda panelde düzenleme yok: devralma tableti salt okunura geçirmek içindir.
 */
export function useOrderEditHold(orderId: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const key = computed(() => ['order-edit-hold', toValue(orderId)] as const)

  const hold = useQuery({
    queryKey: key,
    queryFn: () => api.editHold.status(toValue(orderId)),
    refetchInterval: STATUS_REFETCH_MS,
    refetchOnWindowFocus: true,
  })

  const holder = computed<EditHoldHolder | null>(() => hold.data.value ?? null)
  const isMine = computed(
    () => holder.value !== null && holder.value.clientId === getPanelClientId(),
  )
  const isOwner = computed(() => auth.status?.role === 'owner')
  const canTakeOver = computed(() => isOwner.value && holder.value !== null && !isMine.value)

  const now = useNow({ interval: CLOCK_TICK_MS })
  const line = computed(() => {
    const current = holder.value
    if (current === null) return null
    const base = holdLine(current, isMine.value)
    const withElapsed =
      current.claimedAt === null
        ? base
        : `${base} · ${elapsedText(current.claimedAt, now.value.toISOString())}`
    // Canlı izleme (Web canlı B1 §3.5): tutuş başkasındayken ve bu oturumda sipariş için veri sinyali alındıysa.
    const changedAt = isMine.value ? null : lastChangeAt(toValue(orderId))
    return changedAt === null
      ? withElapsed
      : `${withElapsed} · ${t('records.order.hold.lastChange', { time: dayjs(changedAt).format('HH:mm') })}`
  })

  const takeover = useMutation({
    mutationFn: () => api.editHold.claim(toValue(orderId), true),
    onSuccess: (result) => queryClient.setQueryData(key.value, result.holder),
  })

  /**
   * Düzenleme için tutuşu alır (Web D2 §4d). Başkasındaysa `edit_held` hatası ("Ad düzenliyor") fırlar;
   * tutuş sorgusu her durumda güncel sahibi gösterir.
   */
  const claim = useMutation({
    networkMode: 'always', // internet yokken bekleyip sonradan pencere açmasın; hata hemen söylenir
    mutationFn: async () => {
      const result = await api.editHold.claim(toValue(orderId), false)
      queryClient.setQueryData(key.value, result.holder)
      // Tutuş yok ve bizde değil: sunucu tamamlanmış siparişe tutuş vermez (`held_by_me: false, holder: null`).
      // Bu "başkası düzenliyor" değildir; tutuşsuz doğrudan yazılır (sunucu yazımı kabul eder). Yalnız tutuş
      // gerçekten başkasındaysa hata.
      if (!result.heldByMe && result.holder !== null) {
        throw new ApiError('edit_held', `${result.holder.fullName} düzenliyor`)
      }
      return result.heldByMe
    },
  })

  const release = useMutation({
    mutationFn: () => api.editHold.release(toValue(orderId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key.value }),
  })

  // Panelin tutuşu varken sayfa açıkken tazele.
  let heldOrderId: string | null = null
  watchEffect(() => {
    heldOrderId = isMine.value ? toValue(orderId) : null
  })
  useIntervalFn(() => {
    if (heldOrderId === null) return
    const id = heldOrderId
    api.editHold
      .claim(id, false)
      .then((result) => queryClient.setQueryData(['order-edit-hold', id], result.holder))
      .catch(() => {
        // tazeleme başarısızsa tutuş 30 dk sonra kendiliğinden düşer
      })
  }, REFRESH_HOLD_MS)

  /** Sayfadan çıkış: tutuş bizdeyse bırak (en iyi çaba). */
  function releaseHeld(): void {
    if (heldOrderId === null) return
    const id = heldOrderId
    heldOrderId = null
    api.editHold.release(id).catch(() => {
      // bırakılamazsa 30 dk sonra düşer
    })
    void queryClient.invalidateQueries({ queryKey: ['order-edit-hold', id] })
  }
  // Sipariş değişirse (aynı bileşen farklı sipariş) önceki sipariş bırakılır.
  watch(
    () => toValue(orderId),
    (_next, previous) => {
      if (heldOrderId !== null && heldOrderId === previous) releaseHeld()
    },
  )
  useEventListener(window, 'pagehide', releaseHeld)
  onBeforeUnmount(releaseHeld)

  return { hold, holder, line, isMine, canTakeOver, takeover, claim, release }
}
