import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { api } from '@/lib/api'

/** Firmanın ödeme bildirimleri + banka bilgisi; bekleyen bildirim varsa `pending` dolu. */
export function usePayments() {
  const queryClient = useQueryClient()

  const payments = useQuery({
    queryKey: ['billing', 'payments'],
    queryFn: () => api.billing.myPayments(),
  })
  const billing = useQuery({
    queryKey: ['billing', 'info'],
    queryFn: () => api.billing.info(),
  })

  const pending = computed(() => payments.data.value?.find((n) => n.status === 'pending') ?? null)
  const billingReady = computed(() => (billing.data.value?.iban ?? '') !== '')

  const cancel = useMutation({
    mutationFn: (id: string) => api.billing.cancelPayment(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['billing', 'payments'] }),
  })

  return { payments, billing, pending, billingReady, cancel }
}
