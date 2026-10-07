/**
 * Pencere kutusunun parça sayısıyla büyüyen genişliği (Ölçü Modeli v2 §3e-2).
 *
 * dp sabitleri ekran katmanının olduğu için `src/domain/` dışında, ama
 * RN/Skia import etmez: `jest` bu dosyayı render ağacını yüklemeden sınar.
 * Ölçü çipinin ve yükseklik sütununun boyutları `MeasurementChip` ve
 * `HeightColumn` yerine buradan okunur, ikisi de bu dosyayı kullanır —
 * "çip ne kadar yer kaplar" bilgisi tek yerde dursun.
 */

import { WINDOW_BOX_ASPECT_RATIO } from './layout';

/**
 * Parça çipinin üstündeki "D" / "C" harfi için ayrılan şerit (§3g-2/3), küçük
 * etiket yazısının (12dp) satır yüksekliği. Şerit çerçeve yüksekliğine EKLENİR
 * (gövde küçülmesin) — `windowFrameHeight` bunu içerir.
 */
export const LETTER_ROW_HEIGHT = 16;

/**
 * Pencere çerçevesinin GERÇEK yüksekliği (dp): taban kutu genişliğinin oranı +
 * harf şeridi. `WindowFrame` çizimi ve tuval geometrisi (hit test, içerik
 * boyutu, görünüme getirme) AYNI fonksiyonu kullanır — yükseklik iki yerde ayrı
 * hesaplanmaz. Yükseklik genişlikle (parça sayısıyla) büyümez, §3e-2.
 */
export function windowFrameHeight(baseBoxDp: number): number {
  return baseBoxDp / WINDOW_BOX_ASPECT_RATIO + LETTER_ROW_HEIGHT;
}

/** Çipin alt sınır genişliği (tasarım satır 116: `min-width:52px`). */
export const CHIP_MIN_WIDTH = 52;

/**
 * Seçim halkasının çipin her iki yanında kapladığı ek genişlik: 2px kenar +
 * 2px iç boşluk (`border-2 p-0.5`), iki yan için toplam 8. Halka seçili
 * olmayan çipte de SAYDAM olarak çizilir (yer değiştirmesin diye), bu yüzden
 * her zaman yer kaplar.
 */
export const CHIP_RING_WIDTH = 8;

/** Çipin halkasıyla birlikte kapladığı en küçük genişlik. */
export const CHIP_MIN_OUTER_WIDTH = CHIP_MIN_WIDTH + CHIP_RING_WIDTH;

/** Gövde kenarıyla cetvel çizgisi arası (tasarım satır 148: `right:-62px` → +11). */
export const HEIGHT_EDGE_GAP = 11;
/** Cetvel çizgisi kalınlığı (tasarım satır 149: `width:1px`). */
export const HEIGHT_RULER_WIDTH = 1;
/** Cetvel çizgisiyle çip arası (tasarım satır 148: `gap:6px`). */
export const HEIGHT_RULER_GAP = 6;

/**
 * Tek bir yükseklik sütununun toplam genişliği.
 *
 * **Oran değil sabit dp:** içinde F0-10'un en az 44dp'lik dokunma hedefi var;
 * parmak ucu boyutu ekran genişliğiyle küçülmez.
 */
export const HEIGHT_COLUMN_WIDTH = HEIGHT_EDGE_GAP + HEIGHT_RULER_WIDTH + HEIGHT_RULER_GAP + CHIP_MIN_OUTER_WIDTH;

/**
 * Bir parçanın tuvalde en az kaplaması gereken genişlik: **5 karakterlik bir
 * değerin ("888,5") parça çipindeki genişliği + 8dp aralık** (§3e-2).
 *
 * Hesap (bir kez yapıldı, sabit olarak yazıldı):
 * - Parça çipinin sayısı `font-num-semibold text-[28px]`, yani
 *   BarlowSemiCondensed_600SemiBold 28dp. Fontun `hmtx` tablosundan
 *   "888,5"in ilerleme genişliği 2162/1000 em = **60,5dp**.
 * - Çip: sayı + yatay iç boşluk 2×8 (`px-2`) + kenar 2×1 + seçim halkası
 *   `CHIP_RING_WIDTH` 8 = 60,5 + 16 + 2 + 8 = **86,5dp**.
 * - + komşu çiple arası 8dp = 94,5 → yukarı yuvarlanıp **95**.
 *
 * "162,5" gibi 5 karakterli en geniş gerçekçi değeri (rakamlar tabular,
 * hepsi aynı genişlikte) kapsar. Yazı tipi ölçeği sistem ayarıyla büyütülürse
 * bu değer yetmeyebilir; Faz 0'da sistem yazı ölçeği ele alınmıyor.
 */
export const SLOT_DP = 95;

/**
 * Pencere kutusunun genişliği, **taban kutu birimiyle** (`canvasPosition`
 * ile aynı birim: 1 = taban kutu genişliği).
 *
 * `max(1, (2 × COLUMN_DP + n × SLOT_DP) / baseBoxDp)`: iki yükseklik sütunu
 * + her parçaya `SLOT_DP`. `baseBoxDp` o ekranın GERÇEK taban kutu genişliği
 * (`clampWidth(screenWidth, LAYOUT.windowBox)`) — en dar ekrana göre sabit bir
 * taban kullanmak geniş ekranda pencereyi gereğinden ~1,5 kat geniş yapıyordu
 * (cihazda ölçüldü). Birim (`canvasPosition`'daki 1) aynı taban kutu, yani
 * kaydedilen konumların anlamı değişmedi; başka çözünürlükte pencere biraz
 * farklı genişlikte çıkabilir, komşuya binerse sürüklenir. Yükseklik BÜYÜMEZ (taban kutununki kalır) —
 * çağıran `WINDOW_BOX_ASPECT_RATIO`yu taban genişliğe uygular.
 */
export function windowWidthUnits(segmentCount: number, baseBoxDp: number): number {
  const count = Math.max(segmentCount, 0);
  if (baseBoxDp <= 0) return 1; // taban henüz ölçülmedi: kutu büyütülmez
  return Math.max(1, (2 * HEIGHT_COLUMN_WIDTH + count * SLOT_DP) / baseBoxDp);
}
