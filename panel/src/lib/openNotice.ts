import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import { api } from '@/lib/api'
import { usePanelView } from '@/composables/usePanelView'
import { notificationTarget } from '@/lib/notificationTarget'
import { queryClient } from '@/lib/query-client'
import type { NotificationKind } from '@/types/api'

const text = (value: LocationQuery[string]): string | null =>
  typeof value === 'string' && value !== '' ? value : null

/** Telefon bildirimine basılınca: okundu yapar, zille aynı yere götürür; yeri olmayan (duyuru) listeye gider. */
export function openNotice(query: LocationQuery): RouteLocationRaw {
  const { isLight } = usePanelView()
  const id = text(query.id)
  // Okundu işareti beklenmez; olmazsa bildirim listede okunmamış kalır.
  if (id !== null) {
    void api.notifications
      .markRead([id])
      .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
      .catch(() => undefined)
  }
  const target = notificationTarget(
    {
      id,
      kind: text(query.kind) as NotificationKind,
      orderId: text(query.orderId),
      refId: text(query.refId),
    },
    isLight.value,
  )
  const fallback = isLight.value ? 'notifications' : 'home'
  // Bildirimin adresindeki sorgu yeni sayfaya taşınmasın.
  return { query: {}, ...((target ?? { name: fallback }) as object) } as RouteLocationRaw
}
