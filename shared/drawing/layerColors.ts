/**
 * Perde çizimlerinin saf renk yardımcıları (Teslim Revize BN). Zeminler seçilen perde renginden tonlanır;
 * yalnız `#RRGGBB` anlaşılır, başka biçim olduğu gibi döner.
 */

/** Göreli parlaklık bunun altındaysa perde koyudur: tonlar ve üstündeki işaretler açık tona döner. */
export const DARK_LUMINANCE = 0.25;
/** Koyu perdede kutunun üstüne düşen işaretlerin açık tonu. */
export const LIGHT_MARK_HEX = '#E8EDEE';
export const WHITE_HEX = '#FFFFFF';
export const BLACK_HEX = '#000000';

function channels(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return match === null ? null : [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

/** `a`dan `b`ye doğrusal karışım; `t` 0-1 aralığına kıstırılır. */
export function mix(a: string, b: string, t: number): string {
  const from = channels(a);
  const to = channels(b);
  if (from === null || to === null) return a;
  const ratio = Math.min(Math.max(t, 0), 1);
  const hex = from.map((value, i) => Math.round(value + (to[i] - value) * ratio).toString(16).padStart(2, '0')).join('');
  return `#${hex.toUpperCase()}`;
}

/** WCAG göreli parlaklık (0-1); `#RRGGBB` değilse `null`. */
export function relativeLuminance(hex: string): number | null {
  const values = channels(hex);
  if (values === null) return null;
  const [r, g, b] = values.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isDarkHex(hex: string | null): boolean {
  if (hex === null) return false;
  const luminance = relativeLuminance(hex);
  return luminance !== null && luminance < DARK_LUMINANCE;
}
