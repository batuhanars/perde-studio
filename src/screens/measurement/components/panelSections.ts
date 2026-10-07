import type { Measurement } from '../../../domain/types';

/**
 * Sağ panelde "Genişlik Parçaları" listesinin BAŞLANGIÇTA açık kalacağı en
 * çok parça sayısı (Ölçü Modeli v2 §3c-2). 5 ve altı bir bakışta okunur
 * (perdecinin tipik D·C·D·C·D penceresi); 6'dan sonra liste paneli aşağı
 * uzatıp "Perdeler"i ve ekleme düğmelerini ekran dışına itiyordu (23 camlık
 * kış bahçesi işinde cihazda görüldü). Eşik yalnız ilk gösterimde uygulanır.
 */
export const SEGMENTS_INITIALLY_OPEN_MAX = 5;

/** Parça listesi pencere ilk kez panelde gösterilirken açık mı başlasın? */
export function initialSegmentsOpen(segmentCount: number): boolean {
  return segmentCount <= SEGMENTS_INITIALLY_OPEN_MAX;
}

/** Girilmemiş (`null`) genişlik sayısı — yalnız genişlikler, yükseklikler değil (§3c-2). */
export function missingWidthCount(segments: readonly { width: Measurement }[]): number {
  return segments.filter((segment) => segment.width === null).length;
}

/** Başlıktaki eksik metni: `"18 eksik"`; sıfırsa `null` (yazılmaz). */
export function missingWidthText(missing: number): string | null {
  return missing > 0 ? `${missing} eksik` : null;
}
