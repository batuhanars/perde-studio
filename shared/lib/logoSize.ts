import { isLogoWithinLimit } from '../domain/catalog';

/** Logonun uzun kenarı en çok bu kadar piksel olur (Logo contract §1/2). */
export const LOGO_MAX_EDGE = 600;

/**
 * 600 px'lik PNG bulut sınırını aşarsa (fotoğraf gibi renkli logo) sırayla denenen uzun kenarlar. Sonuncusu her
 * görselde sığar: 200 × 200 × 4 bayt, sıkıştırılmasa bile base64 olarak ~213 bin karakter.
 */
export const LOGO_FALLBACK_EDGES = [520, 440, 360, 280, 200] as const;

/**
 * Küçültme hedefi: uzun kenarı `maxEdge`e indiren `{ width }` ya da
 * `{ height }` (manipulator öbür kenarı orantılı bulur). Zaten sığıyorsa ya da
 * boyut bilinmiyorsa (`0`, sistem vermedi) `null`: büyütme yok.
 */
export function logoResizeTarget(
  width: number,
  height: number,
  maxEdge: number = LOGO_MAX_EDGE,
): { width: number } | { height: number } | null {
  if (!(width > 0) || !(height > 0)) return null;
  if (Math.max(width, height) <= maxEdge) return null;
  return width >= height ? { width: maxEdge } : { height: maxEdge };
}

/**
 * Logo bulut sınırına sığmıyorsa sığana kadar küçültür; sığıyorsa olduğu gibi döner. `renderAt` logoyu verilen uzun
 * kenara indirip PNG data URI verir. Hiçbiri sığmazsa fırlatır: sığmayan logo kaydedilirse bulut ayarları reddeder.
 */
export async function fitLogoToLimit(dataUri: string, renderAt: (maxEdge: number) => Promise<string>): Promise<string> {
  if (isLogoWithinLimit(dataUri)) return dataUri;
  for (const edge of LOGO_FALLBACK_EDGES) {
    const smaller = await renderAt(edge);
    if (isLogoWithinLimit(smaller)) return smaller;
  }
  throw new Error('Logo bulut sınırına sığmadı.');
}
