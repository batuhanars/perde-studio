/** `placeholderTextColor` `className`den okuyamıyor: `text.label` token'ının kopyası. */
const PLACEHOLDER_COLOR = '#8B999B';

/**
 * Boş alanın örnek yazısı. Fiyat, ölçü ve katsayı alanlarına konmaz: gri sayı girilmiş değer sanılır.
 */
export function placeholder(text: string): { placeholder: string; placeholderTextColor: string } {
  return { placeholder: text, placeholderTextColor: PLACEHOLDER_COLOR };
}
