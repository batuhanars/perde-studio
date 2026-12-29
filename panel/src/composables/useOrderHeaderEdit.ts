import { editedOrderHeader, type Order } from '@shared/domain/order'
import { orderToRow } from '@shared/persistence/rows'
import { notifySuccess } from '@/lib/notify'

/**
 * Teslim tarihi + not kaydetme akışı (Web D2 §4d): `start` tutuşu alır ve alanları doldurur, `save` yazar ve tutuşu
 * bırakır, `cancel` yazmadan bırakır. Tam panel formu bunları, sade görünümün teslim satırı `saveDelivery`yi kullanır.
 */
export function useOrderHeaderEdit(order: () => Order) {
  const { holder, isMine, claim, release } = useOrderEditHold(() => order().id)
  const write = useCompanyWrite()
  const { t } = useI18n()
  const { writeErrorText } = useWriteError()

  const editing = ref(false)
  const deliveryDate = ref('')
  const note = ref('')

  // İptal sipariş: düğme pasif, tutuş alınmaz (Teslim Revize BE2).
  const cancelled = computed(() => order().cancelledAt !== null)
  const lockedByOther = computed(() => cancelled.value || (holder.value !== null && !isMine.value))
  const noteLocked = computed(() => order().lockedAt !== null || cancelled.value)
  const saving = computed(() => write.isPending.value)
  const busy = computed(
    () => claim.isPending.value || write.isPending.value || release.isPending.value,
  )
  const errorText = computed(() => {
    const error = claim.error.value ?? write.error.value
    return error ? writeErrorText(error) : null
  })

  async function start(): Promise<boolean> {
    if (cancelled.value) return false
    write.reset()
    try {
      await claim.mutateAsync()
    } catch {
      return false // hata çağıranın yerinde gösterilir (tutuş başkasında)
    }
    deliveryDate.value = order().deliveryDate ?? ''
    note.value = order().note ?? ''
    editing.value = true
    return true
  }

  async function cancel(): Promise<void> {
    editing.value = false
    claim.reset()
    write.reset()
    await release.mutateAsync().catch(() => undefined)
  }

  async function save(): Promise<void> {
    if (busy.value) return
    const current = order()
    const next = editedOrderHeader(current, {
      deliveryDate: deliveryDate.value === '' ? null : deliveryDate.value,
      note: note.value,
    })
    try {
      if (next !== current) {
        await write.mutateAsync([
          { table: 'orders', id: next.id, row: orderToRow(next), before: orderToRow(current) },
        ])
        notifySuccess(t('feedback.orderSaved'))
      }
    } catch {
      return // hata formda, girilenler durur
    }
    editing.value = false
    await release.mutateAsync().catch(() => undefined)
  }

  /**
   * Satır içi teslim tarihi (telefon): tek adımda tutuş al, yaz, bırak; hata metnini döndürür. Bileşen kapanırken de
   * çalışır: kapanan bileşenin `isPending`i güncellenmediği için `busy`ye bakmaz.
   */
  async function saveDelivery(value: string | null): Promise<string | null> {
    if (cancelled.value) return null
    write.reset()
    try {
      await claim.mutateAsync()
    } catch (error) {
      return writeErrorText(error)
    }
    const current = order()
    const next = editedOrderHeader(current, { deliveryDate: value, note: current.note ?? '' })
    let failure: string | null = null
    try {
      if (next !== current) {
        await write.mutateAsync([
          { table: 'orders', id: next.id, row: orderToRow(next), before: orderToRow(current) },
        ])
        notifySuccess(t('feedback.orderSaved'))
      }
    } catch (error) {
      failure = writeErrorText(error)
    }
    await release.mutateAsync().catch(() => undefined)
    return failure
  }

  return {
    saveDelivery,
    editing,
    deliveryDate,
    note,
    lockedByOther,
    cancelled,
    noteLocked,
    busy,
    saving,
    errorText,
    start,
    cancel,
    save,
  }
}
