/**
 * Dosya adı parçası (Teslim Revize A, A-f): müşteri adından ASCII, güvenli bir
 * parça üretir. `foldTurkish` küçük harfe çevirdiği için KULLANILMAZ; burada
 * büyük/küçük harf korunur.
 */
const TURKISH_TO_ASCII: Record<string, string> = {
  ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U',
};

const MAX_LENGTH = 40;

export function fileNamePart(name: string | null): string {
  if (name === null) return '';
  const ascii = name.replace(/[çÇğĞıİöÖşŞüÜ]/g, (char) => TURKISH_TO_ASCII[char]);
  const dashed = ascii.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return dashed.slice(0, MAX_LENGTH).replace(/-+$/, '');
}

/** `<önek>-<no>[-<ad>].pdf`; ad boşsa ya da yalnız simgeyse bugünkü biçim. */
export function pdfFileName(prefix: string, orderNumber: number, customerName: string | null): string {
  const part = fileNamePart(customerName);
  return part === '' ? `${prefix}-${orderNumber}.pdf` : `${prefix}-${orderNumber}-${part}.pdf`;
}
