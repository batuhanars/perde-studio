import { effectiveFonHeight, effectiveFonWidth, includedLayers, isMeasuredProduct, isSizeOptional } from './product';
import type { ProductLayer, Room, Window } from './types';

/**
 * Bir odadaki eksik iş özeti (F0-11): girilmemiş ölçü sayısı. Ürün artık
 * parçaya bağlı olmadığı için "konumu yok" diye ikinci bir sayı kalmadı
 * (Ölçü Modeli v2 §2a/8).
 */
export interface MissingSummary {
  /** Girilmemiş ölçü sayısı (`null` olan her genişlik ve yükseklik, fon ve mekaniğin G × Y'si). */
  measurements: number;
}

/** Ürünün girilmemiş kendi ölçüleri (0-2). Ölçüsü isteğe bağlı üründe (`isSizeOptional`) sayılmaz. */
export function layerMissingSizes(layer: ProductLayer, layers: readonly ProductLayer[]): number {
  if (!isMeasuredProduct(layer) || isSizeOptional(layer)) return 0;
  // Fonda eşten gelen ön değer DOLU sayılır (G3).
  const width = layer.type === 'fon' ? effectiveFonWidth(layer, layers) : layer.width;
  const height = layer.type === 'fon' ? effectiveFonHeight(layer, layers) : layer.height;
  return (width === null ? 1 : 0) + (height === null ? 1 : 0);
}

/** Yalnız adetle satılan duvar kağıdı olan pencere: ölçüsüz de satılır, pencere ölçüsü eksik sayılmaz. */
function hasOnlyPieceWallpaper(win: Window): boolean {
  return win.productLayers.length > 0 && win.productLayers.every((layer) => layer.type === 'duvar_kagidi' && isSizeOptional(layer));
}

/**
 * Tek pencerenin eksikleri (§2b): her `null` parça genişliği, `leftHeight` ve
 * `rightHeight` (ayrı ayrı), her fon ve mekaniğin `width` ve `height`i.
 * **Tül sayılmaz** (kendi ölçüsü yok), rustik de sayılmaz (ölçü değil, var/yok).
 */
export function windowMissing(win: Window): MissingSummary {
  if (hasOnlyPieceWallpaper(win)) return { measurements: 0 };
  const missingWidths = win.widthSegments.filter((segment) => segment.width === null).length;
  // İki yükseklik ayrı ayrı sayılır: eşit olsalar da perdeci ikisini de yazar
  // (Ölçü Modeli v2 §2b, "sağ = sol" kısayolu yok).
  const missingHeights = [win.leftHeight, win.rightHeight].filter((height) => height === null).length;
  // Siparişe dahil olmayan ürün eksik ölçü sayımına girmez (B-g).
  const missingProductSizes = includedLayers(win.productLayers).reduce(
    (sum, layer) => sum + layerMissingSizes(layer, win.productLayers),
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
