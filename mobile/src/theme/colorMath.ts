/**
 * Renk seçici için saf renk dönüşümleri (Teslim Revize AG). Paket yok; HSV <-> `#RRGGBB`.
 * `h` derece (0-360, 360 = 0), `s` ve `v` 0-1. Çıktı hep büyük harf `#RRGGBB`.
 */

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

function channelHex(value: number): string {
  return Math.round(clamp01(value) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/** HSV -> büyük harf `#RRGGBB`. Aralık dışı değerler sınıra çekilir; `h` 360 ile sarılır. */
export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp01(s);
  const val = clamp01(v);
  const chroma = val * sat;
  const sector = hue / 60;
  const x = chroma * (1 - Math.abs((sector % 2) - 1));
  const m = val - chroma;
  let r = 0;
  let g = 0;
  let b = 0;
  if (sector < 1) [r, g, b] = [chroma, x, 0];
  else if (sector < 2) [r, g, b] = [x, chroma, 0];
  else if (sector < 3) [r, g, b] = [0, chroma, x];
  else if (sector < 4) [r, g, b] = [0, x, chroma];
  else if (sector < 5) [r, g, b] = [x, 0, chroma];
  else [r, g, b] = [chroma, 0, x];
  return `#${channelHex(r + m)}${channelHex(g + m)}${channelHex(b + m)}`;
}

/** `#RRGGBB` (büyük/küçük harf) -> HSV; biçim bozuksa `null`. Gri tonlarda `h = 0`, `s = 0`. */
export function hexToHsv(hex: string): Hsv | null {
  const match = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (match === null) return null;
  const r = parseInt(match[1], 16) / 255;
  const g = parseInt(match[2], 16) / 255;
  const b = parseInt(match[3], 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta + 6) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}
