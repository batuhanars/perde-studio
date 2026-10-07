/**
 * Pencere kutusunun parça sayısıyla büyüyen genişliği (Ölçü Modeli v2 §3e-2).
 *
 * dp sabitleri ekran katmanının olduğu için `src/domain/` dışında, ama
 * RN/Skia import etmez: `jest` bu dosyayı render ağacını yüklemeden sınar.
 * Ölçü çipinin ve yükseklik sütununun boyutları `MeasurementChip` ve
 * `HeightColumn` yerine buradan okunur, ikisi de bu dosyayı kullanır —
 * "çip ne kadar yer kaplar" bilgisi tek yerde dursun.
 */

import { LAYOUT } from './layout';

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
 * Kutu genişliğinin hesaplandığı EN DAR ekran: `LAYOUT.windowBox.min`. Birim
 * (`canvasPosition`'daki 1 = taban kutu) bu değerle ölçüldüğü için her
 * ekranda yer yeter; geniş ekranda taban kutu daha büyük olduğundan biraz
 * fazla yer kalır, kabul edildi.
 */
export const MIN_BOX_DP = LAYOUT.windowBox.min;

/**
 * Pencere kutusunun genişliği, **taban kutu birimiyle** (`canvasPosition`
 * ile aynı birim: 1 = taban kutu genişliği).
 *
 * `max(1, (2 × COLUMN_DP + n × SLOT_DP) / MIN_BOX_DP)`: iki yükseklik sütunu
 * + her parçaya `SLOT_DP`. Yükseklik BÜYÜMEZ (taban kutununki kalır) —
 * çağıran `WINDOW_BOX_ASPECT_RATIO`yu taban genişliğe uygular.
 */
export function windowWidthUnits(segmentCount: number): number {
  const count = Math.max(segmentCount, 0);
  return Math.max(1, (2 * HEIGHT_COLUMN_WIDTH + count * SLOT_DP) / MIN_BOX_DP);
}
