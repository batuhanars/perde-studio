import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { CalendarEntryInput } from '@shared/domain/calendarEntry'
import { api } from '@/lib/api'

/** Çıkışta auth store temizler. */
export const CALENDAR_KEY = ['calendar'] as const

/** Görünen günlerin kayıtları (ay ızgarası, en çok 42 gün). */
export function useCalendarEntries(from: Ref<string>, to: Ref<string>) {
  return useQuery({
    queryKey: computed(() => [...CALENDAR_KEY, from.value, to.value]),
    queryFn: () => api.calendar.list(from.value, to.value),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: 'always',
  })
}

export function useCalendarActions() {
  const queryClient = useQueryClient()
  const onSettled = () => queryClient.invalidateQueries({ queryKey: CALENDAR_KEY })
  const save = useMutation({
    mutationFn: (v: { id: string; input: CalendarEntryInput }) => api.calendar.save(v.id, v.input),
    onSettled,
  })
  const setDone = useMutation({
    mutationFn: (v: { id: string; done: boolean }) => api.calendar.setDone(v.id, v.done),
    onSettled,
  })
  const remove = useMutation({
    mutationFn: (id: string) => api.calendar.remove(id),
    onSettled,
  })
  return { save, setDone, remove }
}
