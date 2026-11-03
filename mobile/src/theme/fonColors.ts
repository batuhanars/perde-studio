/**
 * Fon renk paleti (Teslim Revize L4): perde kataloglarında yaygın nötr ve toprak tonları, sabit 16 renk.
 * Seçenek olarak SAKLANAN değer hex'tir (`FonOptions.color`); ad yalnız gösterim içindir. RN/Skia import etmez
 * (`domain/productOptions` özet metni için adı buradan okur).
 */
export interface FonColor {
  hex: string;
  name: string;
}

export const FON_COLORS: readonly FonColor[] = [
  { hex: '#FFFFFF', name: 'Beyaz' },
  { hex: '#F3E9D2', name: 'Krem' },
  { hex: '#D8C3A5', name: 'Bej' },
  { hex: '#9AA0A6', name: 'Gri' },
  { hex: '#3C4043', name: 'Antrasit' },
  { hex: '#14181B', name: 'Siyah' },
  { hex: '#6B4A33', name: 'Kahve' },
  { hex: '#D4A017', name: 'Hardal' },
  { hex: '#6D1F2F', name: 'Bordo' },
  { hex: '#C0392B', name: 'Kırmızı' },
  { hex: '#E8C4C4', name: 'Pudra' },
  { hex: '#6C4A8F', name: 'Mor' },
  { hex: '#1F2A5A', name: 'Lacivert' },
  { hex: '#3A78B5', name: 'Mavi' },
  { hex: '#3F7D4E', name: 'Yeşil' },
  { hex: '#8A8556', name: 'Haki' },
];

/** Hex'in palet adı; paletten olmayan (olmaması gereken) değerde hex'in kendisi. */
export function fonColorName(hex: string): string {
  const upper = hex.toUpperCase();
  return FON_COLORS.find((color) => color.hex === upper)?.name ?? hex;
}
