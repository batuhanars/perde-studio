import { useQueryClient } from '@tanstack/vue-query'
import type { Customer } from '@shared/domain/customer'
import {
  countSignedContracts,
  customerDeleteMessage,
  orderDeleteMessage,
} from '@shared/domain/deletion'
import { holderLabel } from '@shared/domain/editHold'
import { formatOrderNumber, type Order } from '@shared/domain/order'
import {
  archiveCustomerMessage,
  archiveCustomerPlan,
  archiveOrderMessage,
  archiveOrderPlan,
  unarchiveCustomerPlan,
  unarchiveOrderPlan,
  type RecordPlan,
} from '@shared/domain/recordActions'
import {
  customerDeleteRows,
  orderDeleteRows,
  planRowGroups,
  type RecordRowGroups,
} from '@shared/sync/recordWrite'
import { api } from '@/lib/api'
import { notifyError, notifySuccess } from '@/lib/notify'
import { getPanelClientId } from '@/lib/clientId'
import { COMPANY_DATA_KEY } from '@/composables/useCompanyData'

/**
 * Müşteri ve sipariş kayıt işlemleri (Web D9): Arşivle · Arşivden Çıkar · Sil. Kurallar shared'dedir (tablet aynısını
 * kullanır); burada yalnız onay, tutuş denetimi ve yazım sırası var.
 * - Başka cihazın düzenleme tutuşu olan siparişe işlem başlamaz (panelin kendi tutuşu engel değildir).
 * - Müşteri işlemleri iki adımdır: önce sipariş satırları, HEPSİ kabul edildiyse müşteri satırı. Sipariş adımında ret
 *   gelirse müşteri satırı gönderilmez; kabul edilenler olduğu gibi kalır (geri alma yok).
 * Her işlem `true` döner = yapıldı; vazgeçme, engel ve hata `false`; sonuç bildirimle söylenir.
 */
export function useRecordActions() {
  const companyData = useCompanyData()
  const queryClient = useQueryClient()
  const write = useCompanyWrite()
  const { confirm } = useConfirm()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  const busy = computed(() => write.isPending.value)

  const customers = computed(() => companyData.data.value?.customers ?? [])
  const orders = computed(() => companyData.data.value?.orders ?? [])

  /** Başka cihazın tutuşu olan ilk sipariş için engel metni, yoksa `null`. */
  async function holdBlock(targets: readonly Order[], withNumber: boolean): Promise<string | null> {
    const me = getPanelClientId()
    const holders = await Promise.all(targets.map((order) => api.editHold.status(order.id)))
    const index = holders.findIndex((holder) => holder !== null && holder.clientId !== me)
    if (index === -1) return null
    const holder = holders[index]!
    return t(withNumber ? 'records.actions.heldNumbered' : 'records.actions.held', {
      number: formatOrderNumber(targets[index]!.number),
      holder: holderLabel(holder),
    })
  }

  async function writeGroups(groups: RecordRowGroups): Promise<void> {
    if (groups.orderRows.length > 0) await write.mutateAsync(groups.orderRows)
    if (groups.customerRows.length > 0) await write.mutateAsync(groups.customerRows)
  }

  /** Ortak akış: (varsa) tutuş denetimi → (varsa) onay → yazım. */
  async function run(options: {
    guard?: { orders: readonly Order[]; withNumber: boolean }
    confirm?: { title: string; description: string; confirmLabel: string; destructive?: boolean }
    rows: () => RecordRowGroups
    done: string
  }): Promise<boolean> {
    try {
      if (options.guard) {
        const blocked = await holdBlock(options.guard.orders, options.guard.withNumber)
        if (blocked !== null) {
          notifyError(blocked)
          return false
        }
      }
      if (options.confirm) {
        const { destructive, ...texts } = options.confirm
        const ok = await confirm({
          ...texts,
          cancelLabel: t('records.actions.cancel'),
          variant: destructive ? 'destructive' : 'default',
        })
        if (!ok) return false
      }
      await writeGroups(options.rows())
      notifySuccess(options.done)
      return true
    } catch (caught) {
      notifyError(writeErrorText(caught))
      await queryClient.invalidateQueries({ queryKey: COMPANY_DATA_KEY })
      return false
    }
  }

  const archiveLabel = () => t('records.actions.archive')
  const removeLabel = () => t('records.actions.remove')
  const customerOrders = (customer: Customer) =>
    orders.value.filter((o) => o.customerId === customer.id)

  function archiveCustomer(customer: Customer): Promise<boolean> {
    const at = new Date().toISOString()
    const plan = archiveCustomerPlan(customer, orders.value, at)
    return run({
      guard: { orders: plan.orders.map((change) => change.after), withNumber: true },
      confirm: {
        title: t('records.actions.archiveCustomerTitle'),
        description: archiveCustomerMessage(customer.name, plan.orders.length),
        confirmLabel: archiveLabel(),
      },
      rows: () => planRowGroups(plan),
      done: t('feedback.customerArchived'),
    })
  }

  function archiveOrder(order: Order): Promise<boolean> {
    const plan = archiveOrderPlan(order, new Date().toISOString())
    return run({
      guard: { orders: [order], withNumber: false },
      confirm: {
        title: t('records.actions.archiveOrderTitle'),
        description: archiveOrderMessage(order.number),
        confirmLabel: archiveLabel(),
      },
      rows: () => planRowGroups(plan),
      done: t('feedback.orderArchived', { number: formatOrderNumber(order.number) }),
    })
  }

  function restore(plan: RecordPlan, done: string): Promise<boolean> {
    return run({ rows: () => planRowGroups(plan), done })
  }

  function unarchiveCustomer(customer: Customer): Promise<boolean> {
    return restore(unarchiveCustomerPlan(customer, orders.value), t('feedback.customerRestored'))
  }

  function unarchiveOrder(order: Order): Promise<boolean> {
    const customer = customers.value.find((candidate) => candidate.id === order.customerId)
    return restore(
      unarchiveOrderPlan(order, customer),
      t('feedback.orderRestored', { number: formatOrderNumber(order.number) }),
    )
  }

  function deleteCustomer(customer: Customer): Promise<boolean> {
    const own = customerOrders(customer)
    return run({
      guard: { orders: own, withNumber: true },
      confirm: {
        title: t('records.actions.deleteCustomerTitle', { name: customer.name }),
        description: customerDeleteMessage(own.length, countSignedContracts(customer.id, own)),
        confirmLabel: removeLabel(),
        destructive: true,
      },
      rows: () => customerDeleteRows(customer, own),
      done: t('feedback.customerDeleted'),
    })
  }

  function deleteOrder(order: Order): Promise<boolean> {
    return run({
      guard: { orders: [order], withNumber: false },
      confirm: {
        title: t('records.actions.deleteOrderTitle', { number: formatOrderNumber(order.number) }),
        description: orderDeleteMessage(order.contract),
        confirmLabel: removeLabel(),
        destructive: true,
      },
      rows: () => ({ orderRows: orderDeleteRows(order), customerRows: [] }),
      done: t('feedback.orderDeleted', { number: formatOrderNumber(order.number) }),
    })
  }

  return {
    busy,
    archiveCustomer,
    archiveOrder,
    unarchiveCustomer,
    unarchiveOrder,
    deleteCustomer,
    deleteOrder,
  }
}
