import { layerMissingSizes, windowMissing } from './missing';
import type { Order } from './order';
import { itemTotal } from './orderSummary';
import { layerMissingPriceCount } from './pricing';
import { isIncluded } from './product';
import { quickProductRows } from './quickProductRows';

/**
 * İşi tamamlamadan önce telefonda gösterilen eksikler, satır satır. Sayım kuralı `orderWarningText` ile aynıdır
 * (toplamları eşittir); burada yalnız eksiğin YERİ de söylenir.
 */
export interface OrderMissingRow {
  key: string;
  /** Eksiğin bulunduğu pencere; aksesuarda `null`. */
  place: { roomName: string; windowId: string; windowNumber: number } | null;
  /** Perdenin kimliği; pencerenin kendi ölçüsünde ve aksesuarda `null`. */
  layerId: string | null;
  /** Perdenin ya da aksesuarın adı; pencerenin kendi ölçüsünde `null`. */
  label: string | null;
  sizes: number;
  prices: number;
}

export function orderMissingRows(order: Pick<Order, 'rooms' | 'items'>): OrderMissingRow[] {
  const rows = order.rooms.flatMap((room) =>
    room.windows.flatMap((win, index): OrderMissingRow[] => {
      const place = { roomName: room.name, windowId: win.id, windowNumber: index + 1 };
      const products = quickProductRows(win).map(({ id, label, layers }): OrderMissingRow => {
        const counted = layers.filter(isIncluded);
        const missing = counted.filter(
          (layer) => layerMissingSizes(layer, win.productLayers) + layerMissingPriceCount(layer) > 0
        );
        return {
          key: id,
          place,
          // Çiftte eksik yalnız bir bölmedeyse o bölme açılır.
          layerId: missing[0]?.id ?? id,
          label,
          sizes: counted.reduce((sum, layer) => sum + layerMissingSizes(layer, win.productLayers), 0),
          prices: counted.reduce((sum, layer) => sum + layerMissingPriceCount(layer), 0),
        };
      });
      const own = windowMissing(win).measurements - products.reduce((sum, row) => sum + row.sizes, 0);
      return [{ key: win.id, place, layerId: null, label: null, sizes: own, prices: 0 }, ...products];
    })
  );
  const items = order.items.map(
    (item): OrderMissingRow => ({
      key: item.id,
      place: null,
      layerId: null,
      label: item.name,
      sizes: 0,
      prices: itemTotal(item) === null ? 1 : 0,
    })
  );
  return [...rows, ...items].filter((row) => row.sizes + row.prices > 0);
}
