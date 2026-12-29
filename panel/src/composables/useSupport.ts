import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { AnnouncementInput, SupportCreateInput, SupportFilter } from '@/types/support'
import { api } from '@/lib/api'
import { NOTIFICATIONS_KEY } from '@/composables/useNotifications'

/**
 * Çıkışta temizlenen anahtar kökleri. Canlı sinyalde (firma `notice`, yönetici `admin`) liste ve açık talep
 * yeniden çekilir; ayrıca açılışta, pencereye dönüşte ve kendi mesajından sonra yenilenir.
 */
export const SUPPORT_KEY = ['support'] as const
export const SUPPORT_LIST_KEY = ['support', 'list'] as const
export const SUPPORT_THREADS_KEY = ['support', 'thread'] as const
export const supportThreadKey = (id: string) => [...SUPPORT_THREADS_KEY, id] as const
export const ADMIN_SUPPORT_KEY = ['admin', 'support'] as const
export const ADMIN_SUPPORT_LIST_KEY = [...ADMIN_SUPPORT_KEY, 'list'] as const
export const ADMIN_SUPPORT_COUNT_KEY = [...ADMIN_SUPPORT_KEY, 'count'] as const
export const ADMIN_SUPPORT_THREADS_KEY = [...ADMIN_SUPPORT_KEY, 'thread'] as const

const ADMIN_POLL_MS = 30_000
const COUNT_POLL_MS = 60_000

export function useSupportList() {
  return useQuery({
    queryKey: SUPPORT_LIST_KEY,
    queryFn: () => api.support.list(),
    refetchOnWindowFocus: 'always',
  })
}

export function useSupportThread(id: Ref<string>) {
  return useQuery({
    queryKey: computed(() => supportThreadKey(id.value)),
    queryFn: () => api.support.get(id.value),
    refetchOnMount: 'always',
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

export function useAdminSupportList(
  status: Ref<SupportFilter>,
  page: Ref<number>,
  search: Ref<string>,
) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_SUPPORT_LIST_KEY, status.value, page.value, search.value]),
    queryFn: () => api.adminSupport.list(status.value, page.value, search.value),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: 'always',
    refetchInterval: ADMIN_POLL_MS,
  })
}

export function useAdminSupportThread(id: Ref<string>) {
  return useQuery({
    queryKey: computed(() => [...ADMIN_SUPPORT_THREADS_KEY, id.value]),
    queryFn: () => api.adminSupport.get(id.value),
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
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
    mutationFn: (input: AnnouncementInput) => api.adminSupport.announce(input),
    // Cevabı alınamayan istek gitmiş olabilir: her durumda geçmiş yenilenir.
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => api.adminSupport.deleteAnnouncement(id),
    onSettled: refresh,
  })
  return { list, announce, remove }
}

/** Bir duyurunun okuyan / okumayan firmaları; `id` `null` ise istek atılmaz. */
export function useAnnouncementRecipients(id: Ref<string | null>) {
  return useQuery({
    queryKey: computed(() => [...ANNOUNCEMENTS_KEY, id.value, 'recipients']),
    queryFn: () => api.adminSupport.announcementRecipients(id.value!),
    enabled: computed(() => id.value !== null),
    refetchOnMount: 'always',
  })
}

/** Sol menü rozeti: cevap bekleyen talep sayısı. */
export function useWaitingSupportCount() {
  const auth = useAuthStore()
  const { data } = useQuery({
    queryKey: ADMIN_SUPPORT_COUNT_KEY,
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
