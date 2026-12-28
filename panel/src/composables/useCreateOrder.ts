import { useMutation } from '@tanstack/vue-query'
import type { Customer } from '@shared/domain/customer'
import { newOrder, type Order } from '@shared/domain/order'
import { customerToRow, flattenOrder, type TableRowEntry } from '@shared/persistence/rows'
import { newId } from '@shared/lib/id'
import { api } from '@/lib/api'

/** Var olan müşterinin kimliği ya da işle birlikte kaydedilecek yeni müşteri. */
export type OrderTarget = string | Customer

/**
 * Müşteriye yeni sipariş açar (Web D2 §4c): numara sunucu sayacından, sipariş tabletle aynı `newOrder`dan (boş
 * doğar, oda yok), `sync_push` ile yazılır. Tutuş alınmaz (tablet hemen açabilsin). Çözülünce yeni sipariş kimliği.
 *
 * Yeni müşteri işle aynı yükte gider (sunucu müşteriyi önce yazar). Yazım yarım kalırsa taslak saklanır: tekrar
 * denemede aynı kimlik ve numara gönderilir, cevabı kaybolan ilk deneme ikinci kayıt oluşturmaz.
 */
export function useCreateOrder() {
  const write = useCompanyWrite()
  let draft: Order | null = null
  return useMutation({
    mutationFn: async (target: OrderTarget): Promise<string> => {
      const customerId = typeof target === 'string' ? target : target.id
      const order =
        draft?.customerId === customerId
          ? draft
          : newOrder({
              id: newId(),
              customerId,
              number: await api.orders.reserveNumber(),
              orderDate: new Date().toISOString(),
            })
      draft = order
      const rows: TableRowEntry[] = []
      if (typeof target !== 'string') {
        rows.push({ table: 'customers', id: target.id, row: customerToRow(target) })
      }
      flattenOrder(order, rows)
      await write.mutateAsync(rows)
      draft = null
      return order.id
    },
  })
}
