import { formatQuantity, layerQuantityUnit } from './pricing';
import { isIncluded } from './product';
import type { Room } from './types';

/**
 * Odadaki rustik sayımı (Teslim Revize I1): kaç adet rustik, toplam kaç metre.
 * Yalnız siparişe dahil rustikler sayılır. Metre = `pricing.quantity` (fiyatlanan
 * değer) toplamı, yalnız birimi `mt` olanlar; miktarı `null` olan adetle sayılır
 * ama metreye girmez (`missingMeters`). Birimi `adet` olan eski kayıt adetle
 * sayılır, metreye girmez, uyarı üretmez. Fiyatı ve toplamları etkilemez.
 */
export interface RustikTally {
  count: number;
  /** Metresi bilinen rustiklerin toplamı; hiçbirinin metresi yoksa `null`. */
  meters: number | null;
  /** Birimi `mt` olup miktarı `null` olan rustik sayısı. */
  missingMeters: number;
}

/** Odada dahil rustik yoksa `null`. */
export function roomRustikTally(room: Pick<Room, 'windows'>): RustikTally | null {
  let count = 0;
  let meters: number | null = null;
  let missingMeters = 0;
  for (const win of room.windows) {
    for (const layer of win.productLayers) {
      if (layer.type !== 'rustik' || !isIncluded(layer)) continue;
      count += 1;
      if (layerQuantityUnit(layer) !== 'mt') continue;
      const quantity = layer.pricing.quantity;
      if (quantity === null) missingMeters += 1;
      else meters = (meters ?? 0) + quantity;
    }
  }
  return count === 0 ? null : { count, meters, missingMeters };
}

/** "Rustik toplamı: 2 adet · 6,40 mt · 1 rustiğin metresi yok"; sayım yoksa `null`. */
export function rustikTallyText(tally: RustikTally | null): string | null {
  if (tally === null) return null;
  const parts = [`${tally.count} adet`];
  if (tally.meters !== null) parts.push(formatQuantity(tally.meters, 'mt'));
  if (tally.missingMeters > 0) parts.push(`${tally.missingMeters} rustiğin metresi yok`);
  return `Rustik toplamı: ${parts.join(' · ')}`;
}
