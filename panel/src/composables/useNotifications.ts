import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { api } from '@/lib/api'
import type { NotificationList } from '@/types/api'

/** Firma verisinden ayrı anahtar: bildirim yenilemek `sync_pull` çektirmez. Çıkışta auth store temizler. */
export const NOTIFICATIONS_KEY = ['notifications'] as const

/** Canlı sinyal kaçarsa yedek yenileme aralığı. */
const REFETCH_MS = 5 * 60_000

function markedRead(list: NotificationList, ids: string[] | null): NotificationList {
  const at = new Date().toISOString()
  let marked = 0
  const items = list.items.map((item) => {
    if (item.readAt !== null || (ids !== null && !ids.includes(item.id))) return item
    marked += 1
    return { ...item, readAt: at }
  })
  return { items, unreadCount: ids === null ? 0 : Math.max(0, list.unreadCount - marked) }
}

/**
 * Bildirim listesi (Web Bildirim N1). Yenileme: `notice` sinyali (`useLiveSignals`), pencereye dönüş, 5 dakikada bir.
 * Okundu işareti listeye hemen yansır; sunucu reddederse yeniden çekme doğrusunu getirir.
 */
export function useNotifications() {
  const queryClient = useQueryClient()
  const { t } = useI18n()

  const list = useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: () => api.notifications.list(),
    refetchInterval: REFETCH_MS,
    refetchOnWindowFocus: 'always',
  })

  const markRead = useMutation({
    mutationFn: (ids: string[] | null) => api.notifications.markRead(ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_KEY })
      queryClient.setQueryData<NotificationList>(NOTIFICATIONS_KEY, (current) =>
        current ? markedRead(current, ids) : current,
      )
    },
    onError: () => {
      toast.error(t('notifications.markFailed'))
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  })

  return { list, markRead }
}

/**
 * Okunmamış destek cevapları: sol menü rozeti ve listedeki "Yeni cevap" işareti. Zille aynı sorgu (aynı anahtar);
 * yenilemeyi zil yürütür. Firmasız kullanıcıda sorgu çalışmaz.
 */
export function useUnreadSupportReplies() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: () => api.notifications.list(),
    enabled: computed(() => !!auth.status?.companyId),
  })
  const unread = computed(() =>
    (data.value?.items ?? []).filter((i) => i.kind === 'support_reply' && i.readAt === null),
  )
  return {
    count: computed(() => unread.value.length),
    requestIds: computed(() => new Set(unread.value.map((i) => i.refId))),
  }
}
