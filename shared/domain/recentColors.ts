import type { Order } from './order';

/** Son kullanılan renk listesinin varsayılan uzunluğu (Teslim Revize BK). */
export const RECENT_COLOR_LIMIT = 10;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** `#RRGGBB` (büyük/küçük harf fark etmez) → büyük harf; geçersiz değer → `null`. */
function normalizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return HEX_COLOR.test(text) ? text.toUpperCase() : null;
}

/** Bir işin bütün serbest seçilmiş hex renkleri: perde rengi (`options.color`) ve kurdele rengi (`options.ribbonColor`). */
function orderColors(order: Order): string[] {
  const colors: string[] = [];
  for (const room of order.rooms) {
    for (const window of room.windows) {
      for (const layer of window.productLayers) {
        const options = (layer as { options?: { color?: unknown; ribbonColor?: unknown } }).options;
        if (options === undefined) continue;
        for (const raw of [options.color, options.ribbonColor]) {
          const hex = normalizeHex(raw);
          if (hex !== null) colors.push(hex);
        }
      }
    }
  }
  return colors;
}

/**
 * İşlerde kullanılmış renkler (Teslim Revize BK): en yeni iş üstte, tekil, büyük harf `#RRGGBB`.
 * İş modelinde değişme zamanı yok; "en yeni" = iş tarihi, eşitse iş numarası büyük olan. Arşivli ve iptal dahil.
 * Katalog renk adı (hex olmayan metin) girmez. Silinmiş iş zaten state'te yoktur.
 */
export function recentColors(orders: readonly Order[], limit: number = RECENT_COLOR_LIMIT): string[] {
  const newestFirst = [...orders].sort((a, b) => (a.orderDate === b.orderDate ? b.number - a.number : a.orderDate < b.orderDate ? 1 : -1));
  const seen = new Set<string>();
  for (const order of newestFirst) {
    for (const hex of orderColors(order)) {
      seen.add(hex);
      if (seen.size >= limit) return [...seen];
    }
  }
  return [...seen];
}
