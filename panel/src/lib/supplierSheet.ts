import type { Order } from '@shared/domain/order'
import {
  buildSupplierSheet,
  supplierBrandGroups,
  type SupplierBrandGroup,
  type SupplierBrandSummary,
} from '@shared/domain/supplierSheet'
import type { PersistedState } from '@shared/persistence/buildState'
import { renderSupplierSheetHtml } from '@shared/documents/renderSupplierSheetHtml'
import { DOCUMENT_FONT_CSS, documentsAvailable } from './orderDocument'

/**
 * Sipariş Föyü (Teslim Revize BH2): içerik ve kurallar `shared/`dan (tabletle aynı); panel yalnız girdiyi toplar.
 * Marka satırları tabletteki seçim penceresiyle aynı sayıları verir.
 */
export function panelSupplierSummary(order: Order, state: PersistedState): SupplierBrandSummary {
  return supplierBrandGroups(
    order,
    state.fabrics,
    state.brands,
    state.pleatTypes,
    state.productVariants,
  )
}

export interface PanelSupplierSheet {
  html: string
  /** Önerilen PDF adı (`.pdf` ile), tabletle aynı. */
  fileName: string
  title: string
  group: SupplierBrandGroup
  empty: boolean
  /** Föydeki katman id'leri; "Evet" `withLayersOrdered` ile bunları ilerletir. */
  layerIds: string[]
}

/** Kilitsiz/iptal sipariş, firma adı boşluğu ya da bilinmeyen marka anahtarında `null`. */
export function buildPanelSupplierSheet(
  order: Order,
  state: PersistedState,
  brandKey: string,
  includeSent: boolean,
): PanelSupplierSheet | null {
  if (!documentsAvailable(order) || state.settings.shopName === null) return null
  const group = panelSupplierSummary(order, state).groups.find((g) => g.key === brandKey)
  if (group === undefined) return null
  const sheet = buildSupplierSheet({
    order,
    customerName: state.customers.find((c) => c.id === order.customerId)?.name ?? null,
    group,
    shop: state.settings,
    includeSent,
    at: new Date().toISOString(),
  })
  return {
    html: renderSupplierSheetHtml(sheet, DOCUMENT_FONT_CSS, state.settings.shopLogo),
    fileName: sheet.fileName,
    title: sheet.title,
    group,
    empty: sheet.empty,
    layerIds: sheet.layerIds,
  }
}
