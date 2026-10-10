import { recomputeAutoQuantities } from '../../domain/pricing';
import type { Room } from '../../domain/types';
import { useCatalogStore } from '../catalogStore';
import { updateWindow } from './roomTree';

/**
 * Otomatik moddaki katmanların miktarını yeniden hesaplar (Fiyat contract F4).
 * Katmanın girdisini (genişlik, yükseklik, pile, tür) ya da pencerenin toplam
 * genişliğini değiştiren her eylem, kendi değişikliğinden SONRA bunu çağırır.
 *
 * Pile türleri ve pay o anki katalog durumundan okunur; ayar değişince bu
 * çağrılmaz, yani mevcut katmanlar yeniden hesaplanmaz (F4 son madde). Hiçbir
 * şey değişmediyse oda dizisi aynı referansla döner (geçmişe boş adım yazılmaz).
 */
export function recomputeWindowQuantities(rooms: Room[], windowId: string): Room[] {
  const { pleatTypes, settings } = useCatalogStore.getState();
  return updateWindow(rooms, windowId, (win) => recomputeAutoQuantities(win, pleatTypes, settings));
}
