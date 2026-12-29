import { formatOrderNumber, type Order } from '@shared/domain/order'
import { withLayersOrdered } from '@shared/domain/orderMoney'
import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import type { PersistedState } from '@shared/persistence/buildState'
import { buildPanelSupplierSheet } from '@/lib/supplierSheet'
import { pdfOf, type DocumentPageHandle } from '@/lib/documentPage'

/**
 * Tek işin Sipariş Föyü; tam ve sade ekran aynısını kullanır. Yazdır penceresi kapanınca (`print()` tarayıcıda
 * eşzamanlıdır, döndüğünde kapanmıştır) her seferinde "gönderdiniz mi?" sorulur; panel kaydedileni iptal edilenden ayırt
 * edemez. Evet = `quick(withLayersOrdered)` (tek tık yolu), sonra `leave`.
 */
export function useOrderSupplierSheet(
  props: Readonly<{ order: Order; state: PersistedState; brandKey: string }>,
  leave: () => unknown,
) {
  const { t } = useI18n()
  const { confirm } = useConfirm()
  const edit = useOrderEdit(() => props.order)
  const isWritable = useOrderWritable()

  const includeSent = ref(false)
  const sheet = computed(() =>
    buildPanelSupplierSheet(props.order, props.state, props.brandKey, includeSent.value),
  )

  // Ekranın `ref="page"` verdiği belge.
  const page = useTemplateRef<DocumentPageHandle>('page')
  const pdf = () => pdfOf(page.value, sheet.value?.fileName)

  async function print() {
    const current = sheet.value
    if (!current || current.empty) return
    await page.value?.print(current.fileName)
    await askSent(current.group.name, current.layerIds)
  }

  // Gönder (WhatsApp / e-posta açıldıktan hemen sonra) da aynı "gönderdiniz mi?" sorusunu sorar.
  async function sent() {
    const current = sheet.value
    if (!current || current.empty) return
    await askSent(current.group.name, current.layerIds)
  }

  // Alıcı: markanın tedarikçi telefonu ve e-postası (yoksa numarasız / adressiz açılır).
  const orderLabel = computed(() => formatOrderNumber(props.order.number))
  const subject = computed(() => sendSubject(sheet.value?.title ?? '', orderLabel.value))
  const body = computed(() =>
    sendMessage(sheet.value?.title ?? '', orderLabel.value, props.state.settings.shopName),
  )

  async function askSent(brandName: string, layerIds: string[]) {
    // Yazılamayan işte föy yine yazdırılır ve gönderilir; durum sorulmaz.
    if (!isWritable(props.order)) return
    const ok = await confirm({
      title: t('records.document.supplier.sentTitle'),
      description: t('records.document.supplier.sentBody', { brand: brandName }),
      confirmLabel: t('records.document.supplier.sentYes'),
      cancelLabel: t('records.document.supplier.sentNo'),
    })
    if (!ok) return
    // Hata bildirimle söylenir, durum değişmez; başarıda işe dön.
    if (await edit.quick(withLayersOrdered(props.order, layerIds), t('feedback.supplyOrdered'))) {
      await leave()
    }
  }

  return { edit, includeSent, sheet, subject, body, print, pdf, sent }
}
