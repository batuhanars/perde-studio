import { formatOrderNumber } from '@shared/domain/order'
import { sendMessage, sendSubject } from '@shared/documents/sendLinks'
import {
  buildPanelDocument,
  isPanelDocumentKind,
  type PanelDocumentKind,
} from '@/lib/orderDocument'

/** Adresteki (`/orders/:id/documents/:kind`) belge ve "Gönder" bilgileri; tam ve sade belge ekranı aynısını kullanır. */
export function useOrderDocument() {
  const route = useRoute()
  const companyData = useCompanyData()

  const orderId = computed(() => String(route.params.id))
  const kind = computed<PanelDocumentKind | null>(() => {
    const raw = String(route.params.kind)
    return isPanelDocumentKind(raw) ? raw : null
  })
  const state = computed(() => companyData.data.value)
  const order = computed(() => state.value?.orders.find((o) => o.id === orderId.value) ?? null)
  const customer = computed(
    () => state.value?.customers.find((c) => c.id === order.value?.customerId) ?? null,
  )
  const doc = computed(() =>
    kind.value && order.value && state.value
      ? buildPanelDocument(kind.value, order.value, state.value)
      : null,
  )

  // Alıcı: teklif ve sözleşmede müşterinin telefonu; imalat föyünde numara yok (WhatsApp kişi seçtirir). E-posta adresi yok.
  const phone = computed(() =>
    kind.value === 'production' ? null : (customer.value?.phone ?? null),
  )
  const subject = computed(() =>
    doc.value && order.value
      ? sendSubject(doc.value.title, formatOrderNumber(order.value.number))
      : '',
  )
  const body = computed(() =>
    doc.value && order.value
      ? sendMessage(
          doc.value.title,
          formatOrderNumber(order.value.number),
          state.value?.settings.shopName ?? null,
        )
      : '',
  )

  return { companyData, orderId, kind, order, customer, doc, phone, subject, body }
}
