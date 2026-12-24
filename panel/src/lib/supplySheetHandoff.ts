/**
 * Ürün Takibi → Sipariş Föyü sayfası (SG2): kartta seçili satırlar. Contract gereği adrese yazılmaz, yalnız bellekte
 * durur; sayfa yenilenince boş gelir ve föy varsayılan satırlara düşer.
 */
let handoff: { brandKey: string; keys: ReadonlySet<string> } | null = null

export function rememberSheetSelection(brandKey: string, keys: ReadonlySet<string>): void {
  handoff = { brandKey, keys: new Set(keys) }
}

export function sheetSelectionFor(brandKey: string): ReadonlySet<string> {
  return handoff?.brandKey === brandKey ? handoff.keys : new Set<string>()
}
