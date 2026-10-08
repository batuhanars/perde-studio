import type { Measurement } from '../../../domain/types';

/**
 * Sağ panelde "Genişlik Parçaları" listesinin açık kalacağı en çok parça
 * sayısı (Ölçü Modeli v2 §3c-2). 5 ve altı bir bakışta okunur (perdecinin
 * tipik D·C·D·C·D penceresi); 6'dan sonra liste paneli aşağı uzatıp
 * "Perdeler"i ve ekleme düğmelerini ekran dışına itiyordu (23 camlık kış
 * bahçesi işinde cihazda görüldü). Eşik iki yerde uygulanır: pencere panelde
 * ilk gösterilirken (`initialSegmentsOpen`) ve parça sayısı eşiği yukarı
 * geçerken (`nextSegmentsOpen`, Tur F2 düzeltmesi).
 */
export const SEGMENTS_OPEN_MAX = 5;

/** Parça listesi pencere ilk kez panelde gösterilirken açık mı başlasın? */
export function initialSegmentsOpen(segmentCount: number): boolean {
  return segmentCount <= SEGMENTS_OPEN_MAX;
}

/**
 * Parça sayısı değişince listenin yeni açıklığı (§3c-2 düzeltmesi, Tur F2).
 * Eşik yukarı geçilirse (önceki ≤ eşik, yeni > eşik) ve kullanıcı o pencerede
 * listeye elle dokunmadıysa liste bir kez kapanır. Başka hiçbir değişimde
 * (6→7, 6→5, elle seçim var) açıklık değişmez; eşiğin altına inince kendiliğinden açılmaz.
 */
export function nextSegmentsOpen(
  previousCount: number,
  nextCount: number,
  hasManualChoice: boolean,
  currentOpen: boolean,
): boolean {
  if (hasManualChoice) return currentOpen;
  const crossedUp = previousCount <= SEGMENTS_OPEN_MAX && nextCount > SEGMENTS_OPEN_MAX;
  return crossedUp ? false : currentOpen;
}

/** Girilmemiş (`null`) genişlik sayısı — yalnız genişlikler, yükseklikler değil (§3c-2). */
export function missingWidthCount(segments: readonly { width: Measurement }[]): number {
  return segments.filter((segment) => segment.width === null).length;
}

/** Başlıktaki eksik metni: `"18 eksik"`; sıfırsa `null` (yazılmaz). */
export function missingWidthText(missing: number): string | null {
  return missing > 0 ? `${missing} eksik` : null;
}
