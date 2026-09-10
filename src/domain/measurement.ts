import type { Measurement, WidthSegment } from './types';

/**
 * Metni ölçüye çevirir. Ham `Number()` çağrısının tek meşru alternatifi budur;
 * kod tabanında başka yerde `Number(...)` ile ölçü ayrıştırılmaz (isterler §7.4).
 *
 * Neden: Türkçe ondalık ayracı virgül ve tuş takımında virgül tuşu var.
 * `Number("5,60")` JavaScript'te **NaN** döner. NaN sessizce yayılır, toplamı
 * bozar ve ekranda "NaN" olarak görünür.
 *
 * Sözleşme:
 * - Girdi: kullanıcının tuş takımıyla ürettiği ham metin.
 * - Çıktı: santim cinsinden sayı, ya da `null`.
 * - **Asla `NaN` döndürmez.** Ayrıştırılamayan her girdi `null`'dur.
 * - Boş / yalnız boşluk / yalnız ayraç → `null` (ölçü girilmedi, `0` değil).
 * - Negatif değer ölçü değildir → `null`.
 */
export function parseNum(input: string): Measurement {
  const clean = input.trim().replace(',', '.');

  if (clean === '' || clean === '.') return null;

  // Yalnız [rakam] veya [rakam].[rakam] kabul edilir. Bu kontrol olmadan
  // Number() "0x1f", "1e3", "Infinity" gibi girdileri sessizce sayıya çevirir;
  // tuş takımından bunlar gelmez ama fonksiyon tuş takımına özel değil.
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;

  const num = Number(clean);
  return Number.isFinite(num) ? num : null;
}

/**
 * Genişlik parçalarının toplamı (F0-3). Toplam **saklanmaz, türetilir** —
 * kağıttaki parantez içi sayı hesaplanan değerdir (isterler §5).
 *
 * Sözleşme:
 * - Parçalardan **herhangi biri** `null` ise toplam `null`'dur.
 *   Gerekçe: eksik parçayı atlayıp kalanları toplamak, ekrana pencerenin
 *   toplam genişliği diye **yanlış bir sayı** basar. `null` → ekranda `?`.
 *   Kaç ölçünün eksik olduğunu kullanıcıya F0-11 özeti söyler.
 * - Boş parça listesi → `null` (henüz pencere kurulmamış, toplam `0` değil).
 */
export function totalWidth(segments: readonly WidthSegment[]): Measurement {
  if (segments.length === 0) return null;

  let total = 0;
  for (const segment of segments) {
    if (segment.width === null) return null;
    total += segment.width;
  }
  return total;
}

/** Tuş takımının tuttuğu giriş durumu (tasarımdaki `{a, op, b}` modeli). */
export interface KeypadInput {
  /** Birinci terim, ham metin. */
  a: string;
  /** Satır içi toplama işareti; yoksa `null`. */
  op: '+' | null;
  /** İkinci terim, ham metin. */
  b: string;
}

/**
 * Satır içi toplama (F0-7): "180 artı 5 pay" → 185.
 *
 * Sözleşme:
 * - `op` yoksa sonuç `parseNum(a)`.
 * - `op` var ama `b` henüz boşsa sonuç `parseNum(a)` — usta "180+" yazıp
 *   Tamam'a bastıysa niyeti 180'dir, ölçüyü silmek değil.
 * - Terimlerden biri ayrıştırılamıyorsa sonuç `null`.
 */
export function evaluateKeypadInput(input: KeypadInput): Measurement {
  const a = parseNum(input.a);

  if (input.op === null) return a;
  if (input.b.trim() === '') return a;

  const b = parseNum(input.b);
  if (a === null || b === null) return null;

  return a + b;
}
