import { useQueryClient } from '@tanstack/vue-query'
import { cancelledOrderIdsHit } from '@shared/sync/cancelledGuard'
import type { LocalRowEntry } from '@shared/sync/pushPayload'
import { stateFromPull } from '@shared/sync/pulledState'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'
import { ApiError } from '@/lib/errors'

type PullResult = Parameters<typeof stateFromPull>[0]

/**
 * İptal sipariş kapısı (Teslim Revize BE2): panelin sipariş yazmaları (`useCompanyWrite`, ölçü düzenleyici) yazmadan
 * önce bunu çağırır; iptal siparişe dokunan yığın `order_cancelled` ile reddedilir. Kural `shared/sync/cancelledGuard`.
 */
export function useCancelledGuard(): (rows: readonly LocalRowEntry[]) => void {
  const queryClient = useQueryClient()
  return (rows) => {
    const raw = queryClient.getQueryData<PullResult>(COMPANY_DATA_KEY)
    if (!raw) return
    const cancelled = new Set(
      stateFromPull(raw)
        .orders.filter((order) => order.cancelledAt !== null)
        .map((order) => order.id),
    )
    if (cancelledOrderIdsHit(rows, cancelled).length > 0) throw new ApiError('order_cancelled')
  }
}
