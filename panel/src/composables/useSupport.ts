import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { SupportCreateInput, SupportFilter } from '@/types/support'
import { api } from '@/lib/api'
import { NOTIFICATIONS_KEY } from '@/composables/useNotifications'

/** `notice` sinyalinde ve çıkışta yenilenen / temizlenen anahtar kökleri. */
export const SUPPORT_KEY = ['support'] as const
export const ADMIN_SUPPORT_KEY = ['admin', 'support'] as const

const ADMIN_POLL_MS = 30_000
const COUNT_POLL_MS = 60_000

export function useSupportList() {
  return useQuery({
    queryKey: [...SUPPORT_KEY, 'list'],
    queryFn: () => api.support.list(),
    refetchOnWindowFocus: 'always',
  })
}

export function useSupportThread(id: Ref<string>) {
  return useQuery({
    queryKey: computed(() => [...SUPPORT_KEY, 'thread', id.value]),
    queryFn: () => api.support.get(id.value),
    refetchOnWindowFocus: 'always',
  })
}

export function useSupportActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: SUPPORT_KEY })
  const create = useMutation({
    mutationFn: (input: SupportCreateInput) => api.support.create(input),
    onSuccess: refresh,
  })
  const reply = useMutation({
    mutationFn: (v: { id: string; body: string }) => api.support.reply(v.id, v.body),
    onSuccess: refresh,
  })
  const close = useMutation({
    mutationFn: (id: string) => api.support.close(id),
    onSettled: refresh,
  })
  /** Başarısız olursa bildirim okunmamış kalır; kullanıcıya ayrı hata gösterilmez. */
  const markSeen = useMutation({
    mutationFn: (id: string) => api.support.markSeen(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  })
  return { create, reply, close, markSeen }
}

export function useAdminSupportList(status: Ref<SupportFilter>, page: Ref<number>) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_SUPPORT_KEY, 'list', status.value, page.value]),
    queryFn: () => api.adminSupport.list(status.value, page.value),
    refetchOnWindowFocus: 'always',
    refetchInterval: ADMIN_POLL_MS,
  })
}

export function useAdminSupportThread(id: Ref<string>) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_SUPPORT_KEY, 'thread', id.value]),
    queryFn: () => api.adminSupport.get(id.value),
    refetchOnWindowFocus: 'always',
    refetchInterval: ADMIN_POLL_MS,
  })
}

const ANNOUNCEMENTS_KEY = ['admin', 'announcements'] as const

export function useAnnouncements() {
  const queryClient = useQueryClient()
  const list = useQuery({
    queryKey: ANNOUNCEMENTS_KEY,
    queryFn: () => api.adminSupport.announcements(),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENTS_KEY })
  const announce = useMutation({
    mutationFn: (v: { title: string; body: string }) => api.adminSupport.announce(v.title, v.body),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => api.adminSupport.deleteAnnouncement(id),
    onSettled: refresh,
  })
  return { list, announce, remove }
}

/** Sol menü rozeti: cevap bekleyen talep sayısı. */
export function useWaitingSupportCount() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: [...ADMIN_SUPPORT_KEY, 'count'],
    queryFn: () => api.adminSupport.waitingCount(),
    enabled: computed(() => auth.isSystemAdmin),
    refetchInterval: COUNT_POLL_MS,
    refetchOnWindowFocus: 'always',
  })
  return computed(() => data.value ?? 0)
}

export function useAdminSupportActions() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ADMIN_SUPPORT_KEY })
  const reply = useMutation({
    mutationFn: (v: { id: string; body: string }) => api.adminSupport.reply(v.id, v.body),
    onSuccess: refresh,
  })
  const close = useMutation({
    mutationFn: (id: string) => api.adminSupport.close(id),
    onSettled: refresh,
  })
  return { reply, close }
}
