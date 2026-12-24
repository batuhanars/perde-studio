import { orderChangeRows } from '@shared/sync/orderRowsDiff'
import { notifyError, notifySuccess } from '@/lib/notify'
import { isOrderCancelled, type Order } from '@shared/domain/order'

/**
 * Sipariş düzenleme tutuşu + yazma (Web D3): pencere açılırken tutuş alınır (`begin`), Kaydet yazar ve bırakır
 * (`save`), Vazgeç bırakır (`cancel`); tek tıkluk işlemler (durum seçimi) üçünü art arda yapar (`quick`).
 * Yazılacak satırlar `orderChangeRows`tan çıkar (iş mantığı shared'da: yeni sipariş `shared/domain/orderMoney`
 * fonksiyonlarından gelir, panel yalnız onu verir). Tutuş başkasındaysa `lockedByOther` (düğmeler pasif).
 */
export function useOrderEdit(order: () => Order) {
  const { holder, isMine, claim, release } = useOrderEditHold(() => order().id)
  const write = useCompanyWrite()
  const { writeErrorText } = useWriteError()
  const { t } = useI18n()

  // İptal sipariş tamamen salt okunur (Teslim Revize BE): düğmeler tutuş başkasındaymış gibi pasif.
  const lockedByOther = computed(
    () => isOrderCancelled(order()) || (holder.value !== null && !isMine.value),
  )
  const busy = computed(
    () => claim.isPending.value || write.isPending.value || release.isPending.value,
  )
  const errorText = computed(() => {
    const error = claim.error.value ?? write.error.value
    return error ? writeErrorText(error) : null
  })

  // Bu işlemde tutuş aldık mı (bırakma yalnız o zaman). Tamamlanmış siparişte tutuş alınmaz: sunucu vermez, tablet de
  // almadan yazar (D1 §2b); kilitliyken başka istemcinin tutuşu olamaz (tamamlamada silinir).
  let holding = false

  async function begin(): Promise<boolean> {
    write.reset()
    claim.reset()
    holding = false
    if (isOrderCancelled(order())) {
      claim.reset()
      write.reset()
      return false // iptal siparişte tutuş alınmaz, yazım yok (Teslim Revize BE2)
    }
    if (order().lockedAt !== null) return true
    try {
      holding = (await claim.mutateAsync()) === true
    } catch (error) {
      notifyError(writeErrorText(error))
      return false // tutuş başkasında
    }
    return true
  }

  async function dropHold(): Promise<void> {
    if (!holding) return
    holding = false
    await release.mutateAsync().catch(() => undefined)
  }

  /** Vazgeç / pencere kapandı: yazmadan bırak. */
  async function cancel(): Promise<void> {
    claim.reset()
    write.reset()
    await dropHold()
  }

  /** Kaydet: değişen satırları yaz, başarılıysa tutuşu bırak. Hata varsa `false` (tutuş durur, girilenler kalır). */
  async function save(after: Order, message = t('feedback.saved')): Promise<boolean> {
    if (busy.value) return false
    const rows = orderChangeRows(order(), after)
    try {
      if (rows.length > 0) await write.mutateAsync(rows)
    } catch {
      return false
    }
    if (rows.length > 0) notifySuccess(message)
    await dropHold()
    return true
  }

  /** Pencere gerektirmeyen tek işlem: tutuş al, yaz, bırak. */
  async function quick(after: Order, message?: string): Promise<boolean> {
    if (!(await begin())) return false
    if (await save(after, message)) return true
    await dropHold()
    return false
  }

  return { lockedByOther, busy, errorText, holder, begin, save, cancel, quick }
}
