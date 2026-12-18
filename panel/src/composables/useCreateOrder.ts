import { useMutation } from '@tanstack/vue-query'
import { newOrder } from '@shared/domain/order'
import { flattenOrder, type TableRowEntry } from '@shared/persistence/rows'
import { newId } from '@shared/lib/id'
import { api } from '@/lib/api'

/**
 * Müşteriye yeni sipariş açar (Web D2 §4c): numara sunucu sayacından, sipariş tabletle aynı `newOrder`dan (boş
 * doğar, oda yok), `sync_push` ile yazılır. Tutuş alınmaz (tablet hemen açabilsin). Çözülünce yeni sipariş kimliği.
 */
export function useCreateOrder() {
  const write = useCompanyWrite()
  return useMutation({
    mutationFn: async (customerId: string): Promise<string> => {
      const number = await api.orders.reserveNumber()
      const order = newOrder({
        id: newId(),
        customerId,
        number,
        orderDate: new Date().toISOString(),
      })
      const rows: TableRowEntry[] = []
      flattenOrder(order, rows)
      await write.mutateAsync(rows)
      return order.id
    },
  })
}
