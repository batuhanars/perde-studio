import type { Order } from './order';
import { isIncluded } from './product';

/**
 * Ürün durumu (Teslim Revize AK): satırın mağazaya ulaşma aşaması. Liste sabittir; perdeci düzenleyemez,
 * çünkü teslim bildirimi `in_shop`u tanımak zorunda. Belgelere basılmaz, fiyatı etkilemez.
 */
export type SupplyStatus = 'not_ordered' | 'ordered' | 'in_production' | 'in_shop';

/** Sıra = ilerleme sırası (menüde de bu sırayla görünür). */
export const SUPPLY_STATUSES: readonly SupplyStatus[] = ['not_ordered', 'ordered', 'in_production', 'in_shop'];

/** Yeni doğan satırın durumu. */
export const DEFAULT_SUPPLY_STATUS: SupplyStatus = 'not_ordered';

const LABELS: Record<SupplyStatus, string> = {
  not_ordered: 'Sipariş edilmedi',
  ordered: 'Sipariş verildi',
  in_production: 'İmalatta',
  in_shop: 'Mağazada',
};

export function supplyStatusLabel(status: SupplyStatus): string {
  return LABELS[status];
}

/** Veritabanından gelen değer geçerli mi (CHECK zaten korur; savunma). */
export function isSupplyStatus(value: unknown): value is SupplyStatus {
  return typeof value === 'string' && (SUPPLY_STATUSES as readonly string[]).includes(value);
}

export interface SupplyCounts extends Record<SupplyStatus, number> {
  total: number;
}

/**
 * Siparişin durum sayımı: dahil katmanlar + onların ek kalemleri + aksesuarlar (hediye dahil).
 * Dahil olmayan katmanın ek kalemi de sayılmaz.
 */
export function orderSupplyCounts(order: Pick<Order, 'rooms' | 'items'>): SupplyCounts {
  const counts: SupplyCounts = { not_ordered: 0, ordered: 0, in_production: 0, in_shop: 0, total: 0 };
  const add = (status: SupplyStatus) => {
    counts[status] += 1;
    counts.total += 1;
  };
  for (const room of order.rooms) {
    for (const win of room.windows) {
      for (const layer of win.productLayers) {
        if (!isIncluded(layer)) continue;
        add(layer.supplyStatus);
        for (const addon of layer.addons) add(addon.supplyStatus);
      }
    }
  }
  for (const item of order.items) add(item.supplyStatus);
  return counts;
}

/** Mağazada olmayan satır sayısı. */
export function notInShopCount(counts: SupplyCounts): number {
  return counts.total - counts.in_shop;
}

/**
 * Özet şeridi ve bildirim gövdesi için ortak metin: `N ürün henüz mağazada değil` ya da `Tüm ürünler mağazada`.
 * Hiç satır yoksa (`total === 0`) da `Tüm ürünler mağazada` döner; çağıran önce `total > 0` bakar.
 */
export function notInShopSummary(counts: SupplyCounts): string {
  const missing = notInShopCount(counts);
  return missing === 0 ? 'Tüm ürünler mağazada' : `${missing} ürün henüz mağazada değil`;
}

/** Bildirim gövdesi: `{x} ürün henüz mağazada değil: 2 sipariş edilmedi, 1 sipariş verildi, 1 imalatta` (sıfır olan parça yazılmaz). */
export function notInShopDetail(counts: SupplyCounts): string {
  const missing = notInShopCount(counts);
  if (missing === 0) return 'Tüm ürünler mağazada';
  const parts: string[] = [];
  if (counts.not_ordered > 0) parts.push(`${counts.not_ordered} sipariş edilmedi`);
  if (counts.ordered > 0) parts.push(`${counts.ordered} sipariş verildi`);
  if (counts.in_production > 0) parts.push(`${counts.in_production} imalatta`);
  return `${missing} ürün henüz mağazada değil: ${parts.join(', ')}`;
}
