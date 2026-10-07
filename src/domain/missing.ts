import type { Room, Window } from './types';

/**
 * Bir odadaki eksik iş özeti (F0-11).
 *
 * **İki sayı, tek sayı değil.** F0-11 "N ölçü eksik" diyor ve `measurements`
 * tam olarak odur: girilmemiş genişlik ve yükseklik. Konumu boşalmış ürün
 * katmanı (G6, contract §7i) bir ÖLÇÜ değil — onu aynı sayıya katmak sayının
 * anlamını bulandırırdı, bu yüzden ayrı duruyor.
 */
export interface MissingSummary {
  /** Girilmemiş ölçü sayısı: `width === null` + `height === null`. */
  measurements: number;
  /** Konumu boşalmış ürün katmanı sayısı (parçası silinmiş). */
  unplacedLayers: number;
}

/** Tek pencerenin eksikleri. */
export function windowMissing(win: Window): MissingSummary {
  const missingWidths = win.widthSegments.filter((segment) => segment.width === null).length;
  // İki yükseklik ayrı ayrı sayılır: eşit olsalar da perdeci ikisini de yazar
  // (Ölçü Modeli v2 §2b, "sağ = sol" kısayolu yok).
  const missingHeights = [win.leftHeight, win.rightHeight].filter((height) => height === null).length;
  const unplacedLayers = win.productLayers.filter((layer) => layer.position === null).length;

  return { measurements: missingWidths + missingHeights, unplacedLayers };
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
  let unplacedLayers = 0;

  for (const win of room.windows) {
    const summary = windowMissing(win);
    measurements += summary.measurements;
    unplacedLayers += summary.unplacedLayers;
  }

  return { measurements, unplacedLayers };
}

/**
 * Özetin kullanıcıya görünen metni (F0-11: **hata tonunda değil hatırlatma
 * tonunda**).
 *
 * Hiçbir eksik yoksa `null` döner — çağıran taraf o zaman hiçbir şey
 * göstermez. "Eksik yok" rozeti isterlerde yok, eklenmiyor.
 */
export function missingSummaryText(summary: MissingSummary): string | null {
  const parts: string[] = [];
  if (summary.measurements > 0) parts.push(`${summary.measurements} ölçü eksik`);
  if (summary.unplacedLayers > 0) parts.push(`${summary.unplacedLayers} perdenin konumu yok`);

  return parts.length > 0 ? parts.join(' · ') : null;
}
