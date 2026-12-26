/**
 * Kenar boşluklarını kırpar; kırpma sonrası boşsa `null` döner.
 *
 * Ortak yardımcı (Sipariş Akışı Tur 1a). Aynı "kırp, boşsa null" kuralı
 * hem oda adında (`lib/roomName.ts`) hem müşteri alanlarının üçünde de
 * (ad/telefon/adres, `store/customerStore.ts`) tekrarlanıyordu — dört
 * kullanım, Rule of Three'yi geçti, tek yere çıkarıldı. `normalizeRoomName`
 * artık buna delege ediyor; davranış değişmedi.
 */
export function normalizeOptionalText(input: string): string | null {
  const trimmed = input.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Türkçe kurallarına göre büyük harfe çevirir (`i` → `İ`, `ı` → `I`).
 *
 * `String.prototype.toUpperCase()` / `.toLocaleUpperCase()` (yerel ayar
 * parametresiz) bunu YANLIŞ yapar: çalıştığı ortamın (cihazın/JS motorunun)
 * varsayılan yerel ayarı Türkçe değilse `i` → `I` olur, `İ` değil (contract
 * `SIPARIS_AKISI_CONTRACT.md` §7b-2 madde 2 — PM cihaz doğrulamasında
 * "SIPARIŞLER" çizildi, doğrusu "SİPARİŞLER"; kök neden `AppText`in `label`
 * varyantının CSS `text-transform: uppercase`e bırakması, o da yerel
 * ayardan bağımsız/yanlış davranıyor). Tek yerden geçirilir — Türkçe
 * karakterli her büyük harf dönüşümü (etiketler, baş harfler, ürün tipi
 * adları) bunu kullanır; `domain/customer.ts`teki `initialsFromName` ve
 * `ProductLayerLabels.tsx` da (üçüncü kullanım yeri, Rule of Three) buna
 * delege eder.
 */
export function toTurkishUpperCase(text: string): string {
  return text.toLocaleUpperCase('tr-TR');
}

/**
 * Türkçe kurallarına göre küçük harfe çevirir (`İ` → `i`, `I` → `ı`). `toLocaleLowerCase('tr')` ile aynı sonucu verir
 * (kâhin testi: `text.test.ts`) ama tablette (Hermes) ~700 kat hızlıdır; listelerde yerel ayarlı küçültme kullanılmaz.
 */
export function toTurkishLowerCase(text: string): string {
  return text.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}

let turkishCollator: Intl.Collator | null = null;

/**
 * Türkçe alfabetik karşılaştırma; `a.localeCompare(b, 'tr')` ile aynı sıra. `localeCompare` tablette her çağrıda
 * sıralayıcıyı yeniden kurar (600 üründe katalog saniyelerce donuyordu); burada bir kez kurulup saklanır.
 */
export function compareTurkish(a: string, b: string): number {
  if (a === b) return 0;
  turkishCollator ??= new Intl.Collator('tr');
  return turkishCollator.compare(a, b);
}
