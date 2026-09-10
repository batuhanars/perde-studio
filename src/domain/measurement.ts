import type { Measurement, WidthSegment } from './types';

/**
 * Genişlik parçasının gösterim adı — ustanın verdiği isim varsa o, yoksa
 * "Parça N" (bkz. `types.ts`teki `WidthSegment.name` JSDoc'u: "yoksa arayüz
 * 'Parça 1' diye sıradan üretir"). Tuş takımının alan etiketi ve sağ panelin
 * satır adı aynı kuralı kullanır — tek yerde dursun diye buraya alındı.
 */
export function segmentLabel(segment: WidthSegment, index: number): string {
  return segment.name ?? `Parça ${index + 1}`;
}

/**
 * Bir ölçüyü ekranda göstermek için biçimlendirir — virgül ondalık
 * (Türkçe), `null` için `?` (F0-6). `parseNum`in kabul ettiği girdinin
 * ters işlemi. Tuş takımının referans satırı (G4b) ve sağ panelin salt
 * okunur değer satırı (G5a, contract §7g) aynı biçimi kullanır.
 */
export function formatMeasurement(value: Measurement): string {
  return value === null ? '?' : String(value).replace('.', ',');
}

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

/**
 * Genişlik parçalarının tuvaldeki GÖRSEL ağırlığını hesaplar (F0-5, contract
 * §7e). Parçalar gerçek orana göre çizilir, ama girilmemiş (`null`) bir
 * parçanın oranı yoktur — bu fonksiyon o boşluğu doldurur.
 *
 * Kural:
 * - Değeri girilmiş bir parça **kendi değeriyle** ağırlıklanır.
 * - Değeri girilmemiş bir parça, girilmiş olanların **ortalaması** kadar
 *   ağırlık alır — usta bir parçaya değer yazdığında o parça tuvalde
 *   anında gerçek oranına tepki versin, ama henüz girilmemiş parçalar
 *   sıfıra çökmesin.
 * - Hiçbir parça girilmemişse hepsi eşit ağırlıkla (aynı değerle) bölünür.
 *
 * Bu bir **gösterim sezgisidir, sektör kuralı değil** (isterler §7.2'nin
 * yasakladığı türden bir iş kuralı uydurma değil) — tek yerde durur, süre
 * testinde gözden geçirilecek.
 *
 * Piksel/ekran bilgisi taşımaz: saf sayısal ağırlık döner, ağırlıkları
 * orana ve piksel genişliğine çevirmek çağıran tarafın (tuval component'i)
 * işi — bu fonksiyon domain katmanında kalır, RN/Skia'dan habersizdir.
 */
export function segmentDisplayWeights(segments: readonly WidthSegment[]): number[] {
  const filled = segments.filter(
    (segment): segment is WidthSegment & { width: number } => segment.width !== null
  );
  const averageFilledWidth =
    filled.length > 0 ? filled.reduce((sum, segment) => sum + segment.width, 0) / filled.length : 1;

  return segments.map((segment) => segment.width ?? averageFilledWidth);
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
 * Tuş takımı girişi hiç dokunulmamış mı (F0-7, contract §7f — G4b
 * düzeltmesi)? `a` boş ve satır içi toplama başlamamışsa (`op === null`)
 * usta hiçbir şey yazmamış demektir.
 *
 * Bu, "Tamam"a boş girişle basılırsa saklı değerin KORUNMASI gerektiğini
 * belirlemek için var: tuş takımı artık ön-doldurma yapmadan boş açılıyor
 * (G4'te alanın mevcut değeri `a`ya yazılıyordu; bu, alanda `9` varken usta
 * `6` yazınca sessizce `96`ya dönüşen — fark edilmeyen yanlış bir ölçü —
 * riski taşıyordu). Ön-doldurma kalkınca "hiçbir şey yazmadan Tamam"ın ne
 * yapacağı ayrıca tanımlanmalı: veri silmemeli. Aynı ilke oda adı
 * ekleme akışında da var (§7b: boş ad mevcut adı korur).
 */
export function isEmptyKeypadInput(input: KeypadInput): boolean {
  return input.a === '' && input.op === null;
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

/** Tuş takımının giriş birimi (F0-7, contract §7f). Saklama her zaman santim; `m` yalnız giriş kolaylığı. */
export type LengthUnit = 'cm' | 'm';

/**
 * Tuş takımı girişini SANTİME çevirir (F0-7, contract §7f).
 *
 * ⚠️ **Sıra önemli:** önce seçili birimde `evaluateKeypadInput` ile
 * hesaplanır, SONRA birim metreyse ×100 yapılır. Ters sıra (önce ×100 sonra
 * topla) yanlış sonuç verir: `1,80 + 0,05` metre önce `1.85` olarak
 * toplanır, sonra `185`e çevrilir. Tasarımın kendi `Tamam` kodu
 * `Number(st.a) + Number(st.b)` yazıyor — isterler §7.4'ün uyardığı hata
 * (`Number("5,60")` = `NaN`) — burada kopyalanmadı, `evaluateKeypadInput`
 * kullanıldı.
 */
export function evaluateKeypadInputInUnit(input: KeypadInput, unit: LengthUnit): Measurement {
  const result = evaluateKeypadInput(input);
  if (result === null) return null;
  return unit === 'm' ? result * 100 : result;
}
