/**
 * Kılavuz ızgarasının saf geometri hesabı (G10j-2, contract §7m).
 * `windowLayoutGeometry.ts`/`windowOutlineGeometry.ts` ile aynı gerekçe:
 * Skia/RN import eden dosyalar test edilirken bütün render ağacını
 * yüklemesin diye saf hesap ayrı tutuluyor.
 */

/**
 * Bir boyut (x ya da y) için, GÖRÜNTÜ ALANI içinde düşecek ızgara çizgi
 * konumlarını üretir.
 *
 * **Kural değişikliği (G10j-2 — §7k'nin "ızgara zoom'lanmaz, görüntü
 * alanına sabittir" kararını EZER, sahibi kararı 2026-09-14):** ızgara
 * artık tuvalle birlikte hareket eder ve ölçeklenir. Aralık ÖLÇEKLE
 * ÇARPILIR (`interval × scale`), başlangıç ofseti ÖTELEMENİN bu ölçekli
 * aralığa göre KALANIDIR — Figma'daki gibi kılavuz çizgileri de içerikle
 * birlikte kaysın.
 *
 * Sözleşme:
 * - Çizgi konumu = `(öteleme mod (aralık × ölçek)) + k × (aralık × ölçek)`,
 *   `k = 0, 1, 2, ...`, ilk konum `[0, aralık × ölçek)` aralığında.
 * - `translate` NEGATİF olabilir (tuval sola/yukarı kaydırılmış). JS'in
 *   `%` işleci negatif sayılarda negatif kalan döndürebildiği için
 *   (`-5 % 20 === -5`, `15` DEĞİL) sonuç `[0, aralık × ölçek)`'e normalize
 *   edilir.
 * - `viewportLength`, `scale` ya da `interval` sıfır/negatifse boş dizi
 *   döner (savunma amaçlı — zoom sınırı `[0.5, 3]` zaten sıfırı/negatifi
 *   engelliyor, `useCanvasViewport`teki `MIN_SCALE`/`MAX_SCALE`).
 * - Çizgi KALINLIĞI ve RENGİ bu fonksiyonun işi değil — yalnız KONUM
 *   üretir; sabit 1dp kalınlık `CanvasGrid`de, contract "çizgi kalınlığı
 *   ve rengi ölçeklenmez" diyor.
 */
export function computeGridLinePositions(
  viewportLength: number,
  translate: number,
  scale: number,
  interval: number
): number[] {
  if (viewportLength <= 0 || scale <= 0 || interval <= 0) return [];

  const scaledInterval = interval * scale;
  const rawOffset = translate % scaledInterval;
  // `+ 0` -0'ı +0'a çevirir (translate tam kata denk geldiğinde, ör. -20 % 20
  // JS'te -0 döner — matematiksel olarak doğru ama çizgi konumu için anlamsız
  // bir ayrım, testte `toEqual([0, ...])` -0 ile eşleşmiyor).
  const offset = (rawOffset < 0 ? rawOffset + scaledInterval : rawOffset) + 0;

  const positions: number[] = [];
  for (let position = offset; position <= viewportLength; position += scaledInterval) {
    positions.push(position);
  }
  return positions;
}

/** İnce ızgara aralığı (tasarım satır 97: `background-size … 20px 20px`), ÖLÇEKSİZ — `computeGridLinePositions` ölçekle çarpar. */
export const GRID_MINOR_INTERVAL = 20;
/** Kalın ızgara aralığı (tasarım satır 97: `background-size 100px 100px`), ÖLÇEKSİZ. */
export const GRID_MAJOR_INTERVAL = 100;
/** Çizgi kalınlığı — SABİT, ölçeklenmez (contract §7m G10j-2). */
export const GRID_LINE_WIDTH = 1;
