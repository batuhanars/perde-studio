import { includedLayers, isMeasuredProduct } from './product';
import type { Room, Window } from './types';

/**
 * Bir odadaki eksik iş özeti (F0-11): girilmemiş ölçü sayısı. Ürün artık
 * parçaya bağlı olmadığı için "konumu yok" diye ikinci bir sayı kalmadı
 * (Ölçü Modeli v2 §2a/8).
 */
export interface MissingSummary {
  /** Girilmemiş ölçü sayısı (`null` olan her genişlik ve yükseklik, fon ve mekaniğin G × Y'si). */
  measurements: number;
}

/**
 * Tek pencerenin eksikleri (§2b): her `null` parça genişliği, `leftHeight` ve
 * `rightHeight` (ayrı ayrı), her fon ve mekaniğin `width` ve `height`i.
 * **Tül sayılmaz** (kendi ölçüsü yok), rüstik de sayılmaz (ölçü değil, var/yok).
 */
export function windowMissing(win: Window): MissingSummary {
  const missingWidths = win.widthSegments.filter((segment) => segment.width === null).length;
  // İki yükseklik ayrı ayrı sayılır: eşit olsalar da perdeci ikisini de yazar
  // (Ölçü Modeli v2 §2b, "sağ = sol" kısayolu yok).
  const missingHeights = [win.leftHeight, win.rightHeight].filter((height) => height === null).length;
  // Siparişe dahil olmayan ürün eksik ölçü sayımına girmez (B-g).
  const missingProductSizes = includedLayers(win.productLayers).reduce(
    (sum, layer) =>
      isMeasuredProduct(layer) ? sum + (layer.width === null ? 1 : 0) + (layer.height === null ? 1 : 0) : sum,
    0
  );

  return { measurements: missingWidths + missingHeights + missingProductSizes };
}

/**
 * Odanın tamamının eksikleri — F0-11'in özeti oda kapsamında ("ekran üstünde",
 * ekranda seçili olan oda).
 *
 * Penceresi olmayan oda için ikisi de `0` döner: henüz ölçülecek bir şey yok,
 * eksik de yok. "0 ölçü eksik" yazmak hatırlatma değil gürültü olurdu; özeti
 * gösterip göstermemeye çağıran taraf karar verir.
 */
export function roomMissing(room: Room): MissingSummary {
  let measurements = 0;

  for (const win of room.windows) {
    measurements += windowMissing(win).measurements;
  }

  return { measurements };
}

/**
 * Özetin kullanıcıya görünen metni (F0-11: **hata tonunda değil hatırlatma
 * tonunda**).
 *
 * Hiçbir eksik yoksa `null` döner — çağıran taraf o zaman hiçbir şey
 * göstermez. "Eksik yok" rozeti isterlerde yok, eklenmiyor.
 */
export function missingSummaryText(summary: MissingSummary): string | null {
  return summary.measurements > 0 ? `${summary.measurements} ölçü eksik` : null;
}
