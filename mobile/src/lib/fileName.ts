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

/**
 * `<önek>[-<ad>].pdf`, küçük harf, numara yok (Teslim Revize P1). Ad boşsa ya da yalnız
 * simgeyse yalnız önek. Dosya adı biçimi tek bu noktadadır (ayırt edici sonek kararı gelirse buraya).
 */
export function pdfFileName(prefix: string, customerName: string | null): string {
  const part = fileNamePart(customerName);
  return (part === '' ? `${prefix}.pdf` : `${prefix}-${part}.pdf`).toLowerCase();
}
