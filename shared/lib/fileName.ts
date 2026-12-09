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
 * `<önek>[-<ad>][-<sıra>].pdf`, küçük harf, sipariş numarası yok. Ad boşsa ya da yalnız
 * simgeyse yalnız önek (sıra da eklenmez). `sequence` müşterinin kaçıncı siparişi olduğunu söyler
 * (Teslim Revize Q3): 1 ya da verilmemişse sonek yok, 2'den başlayarak `-2`, `-3`. Dosya adı biçimi tek bu noktadadır.
 */
export function pdfFileName(prefix: string, customerName: string | null, sequence = 1): string {
  const part = fileNamePart(customerName);
  if (part === '') return `${prefix}.pdf`.toLowerCase();
  const suffix = sequence > 1 ? `-${sequence}` : '';
  return `${prefix}-${part}${suffix}.pdf`.toLowerCase();
}
