import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import { renderSupplierSheetHtml } from '@shared/documents/renderSupplierSheetHtml'
import { formatOrderDate } from '@shared/domain/order'
import {
  buildSupplySheet,
  supplySheetExcludedMessage,
  supplySheetSelection,
} from '@shared/domain/supplySheet'
import { useSupplyMarking } from '@/composables/useSupplyMarking'
import { useSupplyTracking } from '@/composables/useSupplyTracking'
import { DOCUMENT_FONT_CSS } from '@/lib/orderDocument'
import { sheetSelectionFor } from '@/lib/supplySheetHandoff'
import { pdfOf, type DocumentPageHandle } from '@/lib/documentPage'

/**
 * Tek markanın birden çok işi tek föyde (`/supply/sheet/:brandKey`, SG2). Süzgeçler adres sorgusundan, seçim bellekten.
 * `leave`: "Evet, sipariş verildi" yazıldıktan sonra listeye dönüş. Tam ve sade ekran aynısını kullanır.
 */
export function useSupplySheet(leave: () => unknown) {
  const route = useRoute()
  const { t } = useI18n()
  const { confirm } = useConfirm()
  const { canWrite } = useOwnerWrite()
  const { companyData, state, filtered } = useSupplyTracking()
  const { busy, error, markSheet } = useSupplyMarking()

  const brandKey = computed(() => String(route.params.brandKey))
  const group = computed(
    () => filtered.value?.groups.find((candidate) => candidate.key === brandKey.value) ?? null,
  )
  const selection = computed(() =>
    group.value && state.value
      ? supplySheetSelection(group.value, sheetSelectionFor(brandKey.value), state.value.orders)
      : null,
  )
  const excluded = computed(() => supplySheetExcludedMessage(selection.value?.excludedOpen ?? 0))
  const shopName = computed(() => state.value?.settings.shopName ?? null)

  const sheet = computed(() => {
    if (!canWrite.value || !state.value || !group.value || shopName.value === null) return null
    if (!selection.value || selection.value.layers.length === 0) return null
    return buildSupplySheet({
      orders: state.value.orders,
      customers: state.value.customers,
      group: group.value,
      layers: selection.value.layers,
      fabrics: state.value.fabrics,
      pleatTypes: state.value.pleatTypes,
      variants: state.value.productVariants,
      shop: state.value.settings,
      at: new Date().toISOString(),
    })
  })
  const html = computed(() =>
    sheet.value && state.value
      ? renderSupplierSheetHtml(sheet.value, DOCUMENT_FONT_CSS, state.value.settings.shopLogo)
      : null,
  )

  // Ekranın `ref="page"` verdiği belge.
  const page = useTemplateRef<DocumentPageHandle>('page')
  const pdf = () => pdfOf(page.value, sheet.value?.fileName)

  // Alıcı: markanın tedarikçi telefonu ve e-postası (yoksa numarasız / adressiz açılır).
  const date = computed(() => formatOrderDate(new Date().toISOString()))
  const title = computed(() => sheet.value?.title ?? '')
  const subject = computed(() => sendSubject(title.value, date.value))
  const body = computed(() => sendMessage(title.value, date.value, shopName.value))

  /** Sorulan föy: yazdırma ya da gönderme anındaki satırlar (arada veri yenilense de değişmez). */
  function snapshot() {
    return sheet.value && selection.value
      ? {
          fileName: sheet.value.fileName,
          brand: sheet.value.supplier.brandName,
          layers: selection.value.layers,
        }
      : null
  }

  async function print(): Promise<void> {
    const current = snapshot()
    if (!current) return
    await page.value?.print(current.fileName)
    await askSent(current)
  }

  async function sent(): Promise<void> {
    const current = snapshot()
    if (current) await askSent(current)
  }

  async function askSent(current: NonNullable<ReturnType<typeof snapshot>>): Promise<void> {
    const ok = await confirm({
      title: t('records.document.supplier.sentTitle'),
      description: t('records.document.supplier.sentBody', { brand: current.brand }),
      confirmLabel: t('records.document.supplier.sentYes'),
      cancelLabel: t('records.document.supplier.sentNo'),
    })
    if (!ok) return
    if (await markSheet(current.layers)) {
      await leave()
    }
  }

  return {
    companyData,
    canWrite,
    shopName,
    group,
    excluded,
    sheet,
    html,
    title,
    subject,
    body,
    busy,
    error,
    print,
    pdf,
    sent,
  }
}
