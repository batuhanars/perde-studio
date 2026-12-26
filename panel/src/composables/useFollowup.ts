import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { CompanyNoteInput } from '@/types/followup'
import { api } from '@/lib/api'

/** Firma → son kullanım; liste, Genel Bakış ve firma sayfası aynı sorguyu paylaşır. */
export function useCompanyUsage() {
  const query = useQuery({ queryKey: ['admin', 'usage'], queryFn: () => api.followup.usage() })
  const byCompany = computed(() => new Map((query.data.value ?? []).map((u) => [u.companyId, u])))
  return { query, byCompany }
}

export function useCompanyNotes(companyId: Ref<string>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'notes', companyId.value]),
    queryFn: () => api.followup.notes(companyId.value),
  })
}

export function useDueReminders() {
  return useQuery({ queryKey: ['admin', 'reminders'], queryFn: () => api.followup.reminders() })
}

/** Not yazmaları; ardından not listesi ve Genel Bakış'taki hatırlatmalar tazelenir. */
export function useNoteWrites() {
  const queryClient = useQueryClient()
  const onSettled = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'notes'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'reminders'] }),
    ])
  return {
    save: useMutation({ mutationFn: (v: CompanyNoteInput) => api.followup.saveNote(v), onSettled }),
    setDone: useMutation({
      mutationFn: (v: { id: string; done: boolean }) => api.followup.setNoteDone(v.id, v.done),
      onSettled,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.followup.deleteNote(id), onSettled }),
  }
}
