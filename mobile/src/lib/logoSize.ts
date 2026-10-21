/** Logonun uzun kenarı en çok bu kadar piksel olur (Logo contract §1/2). */
export const LOGO_MAX_EDGE = 600;

/**
 * Küçültme hedefi: uzun kenarı `LOGO_MAX_EDGE`e indiren `{ width }` ya da
 * `{ height }` (manipulator öbür kenarı orantılı bulur). Zaten sığıyorsa ya da
 * boyut bilinmiyorsa (`0`, sistem vermedi) `null`: büyütme yok.
 */
export function logoResizeTarget(width: number, height: number): { width: number } | { height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  if (Math.max(width, height) <= LOGO_MAX_EDGE) return null;
  return width >= height ? { width: LOGO_MAX_EDGE } : { height: LOGO_MAX_EDGE };
}
