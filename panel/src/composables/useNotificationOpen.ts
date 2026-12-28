import { useQueryClient } from '@tanstack/vue-query'
import { supportThreadKey } from '@/composables/useSupport'
import { notificationTarget } from '@/lib/notificationTarget'
import type { AppNotification } from '@/types/api'

/** Bildirim listesi + satıra basınca olanlar: okundu işareti, yönlendirme, duyuru penceresi. */
export function useNotificationOpen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { isLight } = usePanelView()
  const { list, markRead } = useNotifications()

  /** Penceredeki duyuru; `null` ise pencere kapalı. */
  const announcement = ref<AppNotification | null>(null)

  function open(item: AppNotification): void {
    if (item.readAt === null) markRead.mutate([item.id])
    if (item.kind === 'announcement') {
      announcement.value = item
      return
    }
    const target = notificationTarget(item, isLight.value)
    if (target === null) return
    // Talep zaten açıksa bildirime basmak yeni cevabı getirir.
    if (item.kind === 'support_reply' && item.refId !== null)
      void queryClient.invalidateQueries({ queryKey: supportThreadKey(item.refId) })
    void router.push(target)
  }

  return { list, markRead, open, announcement }
}
