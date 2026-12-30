import {
  buildOrderDocument,
  documentFileName,
  documentTitle,
  type DocumentKind,
} from '@shared/domain/document'
import { contractFileName, isContractComplete } from '@shared/domain/contract'
import { documentsAvailable } from '@shared/domain/jobPage'
import { customerOrderSequence, isOrderLocked, type Order } from '@shared/domain/order'
import type { PersistedState } from '@shared/persistence/buildState'
import { renderContractHtml } from '@shared/documents/renderContractHtml'
import { renderDocumentHtml } from '@shared/documents/renderDocumentHtml'

/** Panelde açılabilen belge türleri; teklif/föy tabletteki `DocumentKind`, sözleşme ayrı. */
export const PANEL_DOCUMENT_KINDS = ['quote', 'production', 'contract'] as const
export type PanelDocumentKind = (typeof PANEL_DOCUMENT_KINDS)[number]

export const CONTRACT_TITLE = 'Satış Sözleşmesi'

/**
 * Belge yazı tipi: tablet Barlow'u gömer, panel Google Fonts'tan alır (`style.css` ile aynı aileler).
 * İnternet yoksa sistem yazı tipine düşer, hata gösterilmez.
 */
export const DOCUMENT_FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Semi+Condensed:wght@600;700&display=swap');"

export function isPanelDocumentKind(value: unknown): value is PanelDocumentKind {
  return (PANEL_DOCUMENT_KINDS as readonly unknown[]).includes(value)
}

export function panelDocumentTitle(kind: PanelDocumentKind): string {
  return kind === 'contract' ? CONTRACT_TITLE : documentTitle(kind)
}

export interface PanelDocument {
  html: string
  /** Tabletle aynı dosya adı (`.pdf` ile). */
  fileName: string
  title: string
}

/** Belge düğmelerinin açık olma koşulu (tabletle aynı), kural `shared/`da; firma adı ayrıca aranır. */
export { documentsAvailable }

/** Düğmesi çizilecek belgeler. Panelde imza yok: sözleşme yalnız iki imza da varsa listelenir. */
export function documentKinds(order: Order): PanelDocumentKind[] {
  return PANEL_DOCUMENT_KINDS.filter(
    (kind) => kind !== 'contract' || (isOrderLocked(order) && isContractComplete(order.contract)),
  )
}

/**
 * Belge HTML'ini `shared/` fonksiyonlarıyla kurar (tablet `DocumentButtons` girdisiyle aynı). İptal ya da boş iş,
 * firma adı boşluğu ya da tamamlanmamış sözleşmede `null`.
 */
export function buildPanelDocument(
  kind: PanelDocumentKind,
  order: Order,
  state: PersistedState,
): PanelDocument | null {
  if (!documentsAvailable(order) || state.settings.shopName === null) return null
  const customer = state.customers.find((c) => c.id === order.customerId) ?? null
  const sequence = customerOrderSequence(state.orders, order)
  const logo = state.settings.shopLogo
  if (kind === 'contract') {
    if (!isOrderLocked(order) || !isContractComplete(order.contract)) return null
    return {
      html: renderContractHtml(order.contract, DOCUMENT_FONT_CSS, logo),
      fileName: contractFileName(customer?.name ?? null, sequence),
      title: CONTRACT_TITLE,
    }
  }
  const doc = buildOrderDocument(
    {
      order,
      customer,
      shop: state.settings,
      fabrics: state.fabrics,
      pleatTypes: state.pleatTypes,
      variants: state.productVariants,
      sequence,
      at: new Date().toISOString(),
    },
    kind satisfies DocumentKind,
  )
  return {
    html: renderDocumentHtml(doc, DOCUMENT_FONT_CSS, logo),
    fileName: documentFileName(kind, customer?.name ?? null, sequence, order.number),
    title: documentTitle(kind),
  }
}
