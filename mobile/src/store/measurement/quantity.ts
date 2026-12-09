import { recomputeAutoQuantities } from '@shared/domain/pricing';
import type { Room, Window } from '@shared/domain/types';
import { useCatalogStore } from '../catalogStore';
import { updateWindow } from './roomTree';

/**
 * Otomatik moddaki katmanların miktarını yeniden hesaplar (Fiyat contract F4).
 * Katmanın girdisini (genişlik, yükseklik, pile, tür) ya da pencerenin toplam
 * genişliğini değiştiren her eylem, kendi değişikliğinden SONRA bunu çağırır.
 *
 * `before` eylemden önceki, `after` sonraki oda dizisi: yalnız miktar girdisi
 * değişen katman yeniden hesaplanır (Fiyat Düzeltme D2); diğer otomatik
 * katmanlar eski ayarla hesaplanmış miktarlarını korur.
 *
 * Pile türleri ve pay o anki katalog durumundan okunur; ayar değişince bu
 * çağrılmaz, yani mevcut katmanlar yeniden hesaplanmaz (F4 son madde). Hiçbir
 * şey değişmediyse oda dizisi aynı referansla döner (geçmişe boş adım yazılmaz).
 */
export function recomputeWindowQuantities(before: Room[], after: Room[], windowId: string): Room[] {
  const { pleatTypes, settings } = useCatalogStore.getState();
  const previous = findWindow(before, windowId);
  if (previous === undefined) return after; // eylem öncesi pencere yok: girdi karşılaştırılamaz
  return updateWindow(after, windowId, (win) => recomputeAutoQuantities(previous, win, pleatTypes, settings));
}

function findWindow(rooms: Room[], windowId: string): Window | undefined {
  for (const room of rooms) {
    const found = room.windows.find((win) => win.id === windowId);
    if (found !== undefined) return found;
  }
  return undefined;
}
