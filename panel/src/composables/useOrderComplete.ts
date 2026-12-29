import { useQueryClient } from '@tanstack/vue-query'
import { canCompleteJob } from '@shared/domain/jobPage'
import { formatOrderNumber, isOrderCancelled, lockedOrder, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import { orderChangeRows } from '@shared/sync/orderRowsDiff'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import { notifySuccess } from '@/lib/notify'

/**
 * "İşi Tamamla" (PT): tabletteki `confirmLockOrder` ile aynı kural (`lockedOrder`). Yalnız açık işte, yönetici ve aktif
 * hesapta. Yazım "Düzenlemek için aç" gibi tutuş almadan gider, yalnız `locked_at`; başkasında tutuş varsa düğme pasif
 * (sunucu da reddeder). Eksik uyarısını çağıran gösterir.
 */
export function useOrderComplete(
  source: () => { order: Order; state: PersistedState; edit: ReturnType<typeof useOrderEdit> },
) {
  const isWritable = useOrderWritable()
  const write = useCompanyWrite()
  const queryClient = useQueryClient()
  const { t } = useI18n()

  const visible = computed(() => {
    const { order, state } = source()
    const customerArchived = state.customers.some(
      (c) => c.id === order.customerId && c.archivedAt !== null,
    )
    return isWritable(order) && canCompleteJob(order, customerArchived)
  })
  const heldByOther = computed(() => source().edit.lockedByOther.value)
  const working = computed(() => write.isPending.value)
  const disabled = computed(() => heldByOther.value || source().edit.busy.value || working.value)

  /** En güncel siparişten yazar (onay beklerken veri tazelenmiş olabilir). Tamamlandıysa `true`. */
  async function complete(): Promise<boolean> {
    const { order } = source()
    const rows = orderChangeRows(order, lockedOrder(order, new Date().toISOString()))
    if (rows.length === 0 || isOrderCancelled(order)) return false
    const holdKey = ['order-edit-hold', order.id]
    let completed = false
    try {
      await write.mutateAsync(rows)
      // Sunucu tamamlanan işin tutuşunu siler: yerel durum da boşalır, yenileme zamanlayıcısı onu geri almaz.
      queryClient.setQueryData(holdKey, null)
      notifySuccess(t('feedback.orderCompleted', { number: formatOrderNumber(order.number) }))
      completed = true
    } catch {
      // hata bildirimle söylenir (`useCompanyWrite`); iş açık kalır
    }
    await queryClient.invalidateQueries({ queryKey: holdKey })
    return completed
  }

  return { visible, heldByOther, working, disabled, complete }
}
