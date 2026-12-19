import { recomputeAutoQuantities } from './pricing';
import type { PleatType, ShopSettings } from './catalog';
import type { Room, Window } from './types';
import { updateWindow } from './roomTree';

/** Otomatik miktar hesabının katalog girdisi: pile türleri ve pay. Tablet katalog deposundan, panel katalog verisinden verir. */
export interface QuantityCatalog {
  pleatTypes: readonly PleatType[];
  settings: ShopSettings;
}

/**
 * Otomatik moddaki katmanların miktarını yeniden hesaplar (Fiyat contract F4; Web D4a1: tablet
 * `measurement/quantity.ts`ten taşındı, kural aynı).
 *
 * `before` eylemden önceki, `after` sonraki oda dizisi: yalnız miktar girdisi değişen katman yeniden
 * hesaplanır (Fiyat Düzeltme D2); diğer otomatik katmanlar eski ayarla hesaplanmış miktarlarını korur.
 * Hiçbir şey değişmediyse oda dizisi aynı referansla döner (geçmişe boş adım yazılmaz).
 */
export function recomputeWindowQuantities(before: Room[], after: Room[], windowId: string, catalog: QuantityCatalog): Room[] {
  const previous = findWindow(before, windowId);
  if (previous === undefined) return after; // eylem öncesi pencere yok: girdi karşılaştırılamaz
  return updateWindow(after, windowId, (win) => recomputeAutoQuantities(previous, win, catalog.pleatTypes, catalog.settings));
}

function findWindow(rooms: Room[], windowId: string): Window | undefined {
  for (const room of rooms) {
    const found = room.windows.find((win) => win.id === windowId);
    if (found !== undefined) return found;
  }
  return undefined;
}
