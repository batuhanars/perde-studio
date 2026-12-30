import type { Order } from '@shared/domain/order'
import { orderWarningText } from '@shared/domain/orderSummary'

/** Eksik ölçü ya da fiyat varsa belge açılmadan önce sorar; engellemez. `true` = devam. */
export function useDocumentWarning() {
  const { confirm } = useConfirm()
  const { t } = useI18n()

  return async (order: Order): Promise<boolean> => {
    const warning = orderWarningText(order)
    if (warning === null) return true
    return confirm({
      title: t('records.document.warning.title'),
      description: warning,
      confirmLabel: t('records.document.warning.open'),
      cancelLabel: t('records.document.warning.cancel'),
    })
  }
}
