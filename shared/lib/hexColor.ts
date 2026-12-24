const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** `#RRGGBB` (büyük/küçük harf fark etmez) → büyük harf; geçersiz değer → `null`. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return HEX_COLOR.test(text) ? text.toUpperCase() : null;
}
