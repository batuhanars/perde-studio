import type { Measurement, WidthSegment } from './types';

/**
 * Genişlik parçasının gösterim adı: tipten türer, numara yok — perdeci
 * kâğıtta da D / C yazıyor (Ölçü Modeli v2 §3c). Tuş takımının alan etiketi
 * ve sağ panelin satır adı aynı metni kullanır, tek yerde dursun diye burada.
 */
export function segmentLabel(segment: Pick<WidthSegment, 'kind'>): string {
  return segment.kind === 'wall' ? 'Duvar' : 'Cam';
}

/**
 * Parçanın tek harflik kısaltması: **"D"** (duvar) / **"C"** (cam) — perdeci
 * kâğıtta D C D C D diye yazıyor (§3g-2/3). Parça çipinin üstünde gösterilir,
 * etiket (`segmentLabel`) tam adı taşır.
 */
export function segmentLetter(segment: Pick<WidthSegment, 'kind'>): string {
  return segment.kind === 'wall' ? 'D' : 'C';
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
 * Metni TL tutarına çevirir (Teslim Revize AN5). Türkçe biçim: nokta binlik, virgül ondalık.
 * Geçerli: `1250`, `1250,5`, `1.250`, `1.250,50`, `12.500.000`, `0`. Nokta yalnız ÜÇLÜ grupları ayırabilir;
 * `12.5`, `1.25`, `1.2500`, `1,250.5` belirsizdir ve `null` döner (hata gösterilir, sessizce başka sayıya dönmez:
 * `parseNum("1.250")` 1,25 verirdi). Boş, yalnız boşluk, negatif, harfli girdi `null`; asla `NaN`.
 * Yalnız para alanları için; ölçü, miktar ve katsayı `parseNum`da kalır.
 */
export function parseMoney(input: string): number | null {
  const clean = input.trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/.test(clean)) return null;
  const num = Number(clean.replace(/\./g, '').replace(',', '.'));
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
 *
 * Girdi tipi bilerek `WidthSegment[]` değil **yalnız `width` alanı olan**
 * yapısal bir tip — çağıranın tam bir `WidthSegment` kurmasına gerek yok.
 */
export function totalWidth(segments: readonly { width: Measurement }[]): Measurement {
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

/**
 * Tuş takımının gösterge + ipucu KARARI (F0-7, contract §7m G10j-1).
 *
 * **Kök neden (G10j-1):** `NumericKeypad` bu kararı eskiden alanın
 * DÜZENLEME-ÖNCESİ `currentValue` prop'una bakarak veriyordu. "Sil"
 * tuşu store'u `null` yapıyor ama `NumericKeypad` yeniden açılmıyor
 * (aynı `key`, aynı prop) — `currentValue` prop'u değişmiyor, gösterge
 * "Sil"den SONRA da silinmeden önceki değeri basmaya devam ediyordu.
 * Düzeltme burada değil, çağıran tarafta: `NumericKeypad` artık
 * `currentValue`'yu yalnız İLK REFERANS olarak alıp kendi state'inde
 * tutuyor (`referenceValue`) ve "Sil"de onu da `null` yapıyor — bu
 * fonksiyona hep GÜNCEL referans veriliyor.
 *
 * Üç durum (contract'ın istediği ayrım):
 * 1. **Dolu alan + boş giriş** (`referenceValue !== null`, hiç yazılmadı):
 *    saklı değer soluk tonda gösterilir, ipucu "korunur" der.
 * 2. **"Sil" sonrası** (`referenceValue === null`, hiç yazılmadı):
 *    tasarımın boş durumu — kehribar `?`, boş ipucu.
 * 3. **Yazılmış giriş** (`a`/`op` boş değil): girişin kendisi gösterilir,
 *    referans değerden bağımsız.
 *
 * Saf fonksiyon — RN/Skia'dan habersiz, `NumericKeypad` yalnız dönen
 * `tone`'a göre stil seçer.
 */
export interface KeypadDisplayState {
  /** Gösterge metni. */
  text: string;
  /** `true` ise gösterge SAKLI/boş referansı gösteriyor (soluk stil); `false` ise aktif yazı. */
  isReference: boolean;
  /** Referans DEĞERİ eksik mi (`?`, kehribar) — yalnız `isReference` `true` iken anlamlı. */
  isMissing: boolean;
  /** İpucu satırı metni. */
  hint: string;
}

export function computeKeypadDisplay(input: KeypadInput, referenceValue: Measurement): KeypadDisplayState {
  if (!isEmptyKeypadInput(input)) {
    const liveSum = input.op !== null && input.b !== '' ? evaluateKeypadInput(input) : null;
    return {
      text: input.op !== null ? `${input.a} + ${input.b}${liveSum !== null ? ` = ${formatMeasurement(liveSum)}` : ''}` : input.a,
      isReference: false,
      isMissing: false,
      hint:
        input.op !== null
          ? 'Toplama işlemi · Tamam deyince sonuç yazılır.'
          : 'Ölçü santimetre olarak kaydedilir.',
    };
  }

  if (referenceValue === null) {
    return {
      text: '?',
      isReference: true,
      isMissing: true,
      hint: 'Boş bırakılan ölçüler soru işareti olarak işaretlenir, sonra doldurabilirsin.',
    };
  }

  return {
    text: formatMeasurement(referenceValue),
    isReference: true,
    isMissing: false,
    hint: "Yeni bir değer yazın — hiçbir şey yazmadan Tamam'a basarsanız mevcut değer korunur.",
  };
}

/**
 * Birimsiz tuş takımı kipinin gösterge kararı (Fiyat contract P2 sonucu, P3
 * madde 1): kumaş payı (cm), miktar (mt, m²), birim fiyat (TL). Bunlar ölçü
 * değil: boş alan `?` değil BOŞ gösterilir, "ölçü soru işareti olarak
 * işaretlenir" ipucu çıkmaz. Birim ekranda sabit sonek (kararı çağıran verir).
 * Yazılmış giriş ve dolu alan davranışı `computeKeypadDisplay` ile aynı.
 */
export function computeUnitlessKeypadDisplay(input: KeypadInput, referenceValue: Measurement): KeypadDisplayState {
  if (!isEmptyKeypadInput(input)) {
    const liveSum = input.op !== null && input.b !== '' ? evaluateKeypadInput(input) : null;
    return {
      text: input.op !== null ? `${input.a} + ${input.b}${liveSum !== null ? ` = ${formatMeasurement(liveSum)}` : ''}` : input.a,
      isReference: false,
      isMissing: false,
      hint: input.op !== null ? 'Toplama işlemi · Tamam deyince sonuç yazılır.' : '',
    };
  }

  if (referenceValue === null) {
    return { text: '', isReference: true, isMissing: false, hint: '' };
  }

  return {
    text: String(referenceValue).replace('.', ','),
    isReference: true,
    isMissing: false,
    hint: "Yeni bir değer yazın — hiçbir şey yazmadan Tamam'a basarsanız mevcut değer korunur.",
  };
}
