/**
 * Logo kenar boşluğu kırpma (Teslim Revize AL3): saf, Skia'dan habersiz. `logoPicker` görseli Skia ile çözüp RGBA
 * pikselleri buraya verir, sonuç kutusuna göre `expo-image-manipulator` kırpar.
 */

export interface LogoTrimBounds {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Bu değerin altındaki alfa boş sayılır. */
const EMPTY_ALPHA_MAX = 10;
/** Üç kanalın da bu değerde ya da üstünde olduğu piksel (beyaza yakın) boş sayılır. */
const EMPTY_WHITE_MIN = 245;
/** Dolu kutuya uzun kenarın bu oranı kadar pay eklenir. */
const PADDING_RATIO = 0.02;
/** Kutunun iki kenarı da görselin bu oranından küçükse kirlilik sayılır. */
const NOISE_RATIO = 0.05;

/**
 * RGBA pikselleri (`pixels.length >= width * height * 4`) okur, dolu piksellerin sınır kutusunu bulur ve uzun kenarın
 * %2'si kadar pay ekler (görsel dışına taşmaz). Kırpma gerekmiyorsa `null`: hiç dolu piksel yok, kutu görselin tamamı,
 * ya da kutunun iki kenarı da görselin %5'inden küçük (kirlilik). Koyu ya da renkli zeminli logoda kenar boş sayılmaz.
 */
export function logoTrimBounds(pixels: Uint8Array, width: number, height: number): LogoTrimBounds | null {
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) return null;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = pixels[offset + 3];
      const empty = alpha <= EMPTY_ALPHA_MAX || (pixels[offset] >= EMPTY_WHITE_MIN && pixels[offset + 1] >= EMPTY_WHITE_MIN && pixels[offset + 2] >= EMPTY_WHITE_MIN);
      if (empty) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;

  const filledWidth = maxX - minX + 1;
  const filledHeight = maxY - minY + 1;
  if (filledWidth < width * NOISE_RATIO && filledHeight < height * NOISE_RATIO) return null;

  const pad = Math.round(Math.max(width, height) * PADDING_RATIO);
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(width - 1, maxX + pad);
  const bottom = Math.min(height - 1, maxY + pad);
  const result = { originX: left, originY: top, width: right - left + 1, height: bottom - top + 1 };
  if (result.width === width && result.height === height) return null;
  return result;
}
