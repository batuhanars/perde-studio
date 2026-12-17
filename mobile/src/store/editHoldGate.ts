/**
 * Düzenleme tutuşu kapısı (Web D1 §2b): tutuşu başka istemcide olan siparişlerin kimlikleri. Kilitli sipariş
 * korumasının ve salt okunur hesap kapısının (`writeGate`) ikizi: store eylemlerinin girişi bakar, ekranlar yalnız
 * görünümü uyarlar. `editHoldStore` yazar, ölçü store'ları yalnız okur (döngüsel import yok).
 */
let blocked: ReadonlySet<string> = new Set();

export function setEditBlockedOrders(orderIds: Iterable<string>): void {
  blocked = new Set(orderIds);
}

export function isEditBlocked(orderId: string | null | undefined): boolean {
  return orderId !== null && orderId !== undefined && blocked.has(orderId);
}
