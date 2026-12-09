/**
 * Pencere kutusunun parça sayısıyla büyüyen genişliği (Ölçü Modeli v2 §3e-2).
 *
 * dp sabitleri ekran katmanının olduğu için `src/domain/` dışında, ama
 * RN/Skia import etmez: `jest` bu dosyayı render ağacını yüklemeden sınar.
 * Ölçü çipinin ve yükseklik sütununun boyutları `MeasurementChip` ve
 * `HeightColumn` yerine buradan okunur, ikisi de bu dosyayı kullanır —
 * "çip ne kadar yer kaplar" bilgisi tek yerde dursun.
 */

import { segmentDisplayWeights } from '../domain/measurement';
import type { WidthSegment } from '../domain/types';
import { WINDOW_BOX_ASPECT_RATIO } from './windowBox';
import {
  bodyHeightFactor,
  type MechanicalLike,
  type MechanicalSlotNeeds,
  mechanicalRows,
  mechanicalSlotNeeds,
} from './mechanicalRows';

/**
 * Parça çipinin üstündeki "D" / "C" harfi için ayrılan şerit (§3g-2/3), küçük
 * etiket yazısının (12dp) satır yüksekliği. Şerit çerçeve yüksekliğine EKLENİR
 * (gövde küçülmesin) — `windowFrameHeight` bunu içerir.
 */
export const LETTER_ROW_HEIGHT = 16;

/** Sayı (genişlik çipi) satırına ayrılan şerit yüksekliği (dp); DEV kararı, 44dp'lik dokunma hedefine yer açar (F0-10). */
export const NUMBER_ROW_HEIGHT = 56;
/** Pencere hattının kalınlığı (dp, contract §7e: "pencere hattı 2px"); gövde yarısı kadar içeri alınır. */
export const OUTLINE_STROKE = 2;
/** Üst kenar parçalarının boyu (dp, tasarım satır 120: `height:11px`). */
export const EDGE_STUB_HEIGHT = 11;
/**
 * Toplam genişlik "(…)" satırının yaklaşık yüksekliği (dp): 25dp yazı, ~30dp
 * satır (`WINDOW_BOX_ASPECT_RATIO` JSDoc'undaki "30"). Yazı tipi satır
 * yüksekliğine bağlı olduğu için bir TAHMİN: yalnız `baseBodyHeight`te, yani
 * r ≥ 2 satırda eklenecek dikey payın büyüklüğünde kullanılır. Çizim gövdeyi
 * ölçülmüş tuval yüksekliğinden alır, bu tahminden değil.
 */
export const TOTAL_ROW_HEIGHT = 30;

/**
 * `H0` (§3g-5/4): satır sayısı 0 ya da 1 iken çizilen GÖVDE yüksekliği (dp).
 * Çerçeve yüksekliğinden toplam satırı, harf+sayı şeridini, üst çıkıntıyı ve
 * alt çizgi payını düşer.
 */
export function baseBodyHeight(baseBoxDp: number): number {
  return (
    baseBoxDp / WINDOW_BOX_ASPECT_RATIO +
    LETTER_ROW_HEIGHT -
    TOTAL_ROW_HEIGHT -
    (LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT) -
    OUTLINE_STROKE / 2
  );
}

/**
 * Pencerenin GERÇEK `H0`ı (Teslim J6): satır sayısı 0 ya da 1 iken çizilen gövde
 * yüksekliği. Gövde genişliği izler (kare pencere), tavanı taban kutu genişliği:
 * `max(baseBodyHeight, min(çizim genişliği, baseBoxDp))`. Çizim genişliği =
 * `baseBoxDp × windowWidthUnits − 2 × HEIGHT_COLUMN_WIDTH`. Çok parçalı pencere
 * taban kutu kadar uzar, sonra yalnız genişler. Yükseklik ölçü girildikçe değişir.
 */
export function windowBodyBaseHeight(
  win: { widthSegments: readonly WidthSegment[]; productLayers: readonly MechanicalLike[] },
  baseBoxDp: number
): number {
  const drawWidth = baseBoxDp * windowWidthUnits(win, baseBoxDp) - 2 * HEIGHT_COLUMN_WIDTH;
  return Math.max(baseBodyHeight(baseBoxDp), Math.min(drawWidth, baseBoxDp));
}

/**
 * Pencere çerçevesinin GERÇEK yüksekliği (dp): gövde (`windowBodyBaseHeight ×
 * bodyHeightFactor(satır)`, §3g-5/4, Teslim J6) + toplam satırı + harf şeridi +
 * sayı şeridi + üst çıkıntı + hat payı. Çizim (`WindowFrame`), isabet testi,
 * içerik boyutu ve görünüme getirme AYNI fonksiyonu PENCERE BAŞINA çağırır —
 * yükseklik tek yerde hesaplanır, ikinci hesap yazılmaz.
 */
export function windowFrameHeight(
  win: { widthSegments: readonly WidthSegment[]; productLayers: readonly MechanicalLike[] },
  baseBoxDp: number
): number {
  const rows = mechanicalRows(win.productLayers).length;
  const body = windowBodyBaseHeight(win, baseBoxDp) * bodyHeightFactor(rows);
  return body + TOTAL_ROW_HEIGHT + LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT + OUTLINE_STROKE / 2;
}

/** Çipin alt sınır genişliği (tasarım satır 116: `min-width:52px`). */
export const CHIP_MIN_WIDTH = 52;

/** Sayı boyutuna göre bir karakterin çipteki dp genişliği (Barlow Semi Condensed 28/22dp, rakamlar tabular; JSDoc `SLOT_DP`). */
const CHIP_CHAR_DP = { lg: 14, md: 11 } as const;

/** Çip iç boşluğu `px-2` (2×8) + kenar (2×1): metin dışında kalan genişlik. */
const CHIP_PADDING_AND_BORDER = 18;

/**
 * Çipin metne göre en küçük genişliği (Teslim J1): `max(CHIP_MIN_WIDTH, karakter
 * sayısı × karakter dp + 18)`. Sayı satıra bölünmesin diye (`numberOfLines={1}`)
 * kutu metinden geniş çizilir; sistem yazı ölçeği artık uygulamayı etkilemiyor
 * ama ölçülen genişlik ile çizilen yazı ayrışırsa son harf ikinci satıra
 * düşüp kayboluyordu.
 */
export function chipMinWidth(text: string, numberSize: keyof typeof CHIP_CHAR_DP): number {
  return Math.max(CHIP_MIN_WIDTH, text.length * CHIP_CHAR_DP[numberSize] + CHIP_PADDING_AND_BORDER);
}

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
 * Bir mekaniğin (stor/jaluzi/plise) cam aralığında en az kaplaması gereken
 * genişlik (§3g-4/2): en uzun mekanik etiketi **"JALUZİ"nin tuval etiket
 * fontunda YATAY sığacağı dilim**, yan boşluklar (%6 × 2, en az 4dp'lik)
 * dahil.
 *
 * Hesap (bir kez yapıldı, sabit olarak yazıldı):
 * - Etiket `Barlow_700Bold` 12dp, harf aralığı .1em, büyük harf. Fontun
 *   `hmtx` tablosundan "JALUZİ"nin ilerleme genişliği 39,3dp + 6 harf × 1,2dp
 *   aralık = **46,5dp**; + `px-0.5` iç boşluk 2×2 = **50,5dp**.
 * - Kutu = dilim − 2 × yan boşluk, yan boşluk = max(%6 dilim, 4dp); dilim 58
 *   iken kutu 50 (<50,5). Etiket sığma kuralı (`labelOrientation`) harf
 *   başına 8dp + 4dp ile tahmin eder (JALUZİ → 52), tahmin ölçümden hafif
 *   cömert olduğu için dilim buna göre **60**'a yuvarlandı (kutu 52 ≥ 52).
 */
export const MECH_SLOT_DP = 60;

/**
 * Parçaların tuvaldeki çizim genişlikleri (§3e-2): önce `weights` oranında
 * dağıtılır; `minWidth`in altında kalan parça `minWidth`e çekilir, kalan
 * genişlik diğer parçalara yine orantılı dağıtılır — gerekirse tekrarlanır.
 * Toplam `drawWidth`e eşittir. Oran yalnız çok dar parçada bozulur (F0-5'in
 * sapması bu kadar).
 *
 * Sınır durumları: `minWidth × n > drawWidth` ise hepsi eşit bölünür (en
 * küçük genişlik sağlanamaz); toplam ağırlık `0` ise (hepsi `0`) eşit bölünür;
 * boş liste boş döner.
 */
export function segmentDrawWidths(weights: readonly number[], drawWidth: number, minWidth: number): number[] {
  const count = weights.length;
  if (count === 0) return [];
  if (drawWidth <= 0) return weights.map(() => 0);
  if (minWidth * count >= drawWidth) return weights.map(() => drawWidth / count);

  const widths = new Array<number>(count).fill(0);
  const pinned = new Array<boolean>(count).fill(false);

  // Her turda en az bir parça sabitlenir, en fazla `count` tur.
  for (let round = 0; round <= count; round += 1) {
    const free = weights.map((_, index) => index).filter((index) => !pinned[index]);
    const pinnedCount = count - free.length;
    const available = drawWidth - pinnedCount * minWidth;
    const freeWeight = free.reduce((sum, index) => sum + weights[index], 0);

    let changed = false;
    for (const index of free) {
      widths[index] = freeWeight > 0 ? (weights[index] / freeWeight) * available : available / free.length;
      if (widths[index] < minWidth) {
        pinned[index] = true;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return widths.map((width, index) => (pinned[index] ? minWidth : width));
}

/**
 * Bir parçanın çizimde en küçük parçanın en fazla kaç katı genişlik alacağı
 * (§3i-E1). Kâğıtta da oran kabaca doğru, ölçekli değil; 10 cm duvarın yanındaki
 * 300 cm cam pencereyi 30 kat uzatmasın. PM değeri, tasarımda yok.
 */
export const MAX_SEGMENT_RATIO = 3;

/**
 * Gösterim ağırlıklarına tavan uygular (§3i-E1): `wMin` pozitif ağırlıkların
 * en küçüğü; `0` ağırlık `wMin`e çekilir (0 cm'lik parça da çip kadar yer
 * ister), her ağırlık en fazla `maxRatio × wMin` olur. Pozitif ağırlık yoksa
 * hepsi `1` (eşit). Domain'deki `segmentDisplayWeights` değişmez; tavan
 * gösterim katmanının işi.
 */
export function cappedWeights(weights: readonly number[], maxRatio: number): number[] {
  const positive = weights.filter((weight) => weight > 0);
  if (positive.length === 0) return weights.map(() => 1);
  const wMin = Math.min(...positive);
  return weights.map((weight) => Math.min(weight > 0 ? weight : wMin, maxRatio * wMin));
}

/**
 * Parçaların çizim ağırlığı: gösterim ağırlığı + tavan. `WindowFrame` ve
 * `requiredDrawWidth` ikisi de buradan besleniyor — tek kaynak.
 */
export function segmentDrawWeights(segments: readonly WidthSegment[]): number[] {
  return cappedWeights(segmentDisplayWeights(segments), MAX_SEGMENT_RATIO);
}

/**
 * Üst sınır: parça sayısına göre gereken genişliğin bu kadar katı. Cam çok
 * dar (ör. 5cm'lik cam, 300cm'lik duvarlar) olunca orantı yüzünden cam
 * aralığı hiç yetişmeyebilir; pencere sonsuza büyümesin.
 */
const MAX_DRAW_GROWTH = 6;

/**
 * Pencerenin ihtiyaç duyduğu ÇİZİM genişliği (§3e-2 + §3g-4/2 + §3j/5):
 * her parça en az `SLOT_DP` (orantılı taban, §3i-E1), **ve** her cama bağlı
 * mekanikler için o camın çizilen genişliği ≥ `perGlass × MECH_SLOT_DP`, **ve**
 * cam yokken gövde alanı ≥ `all × MECH_SLOT_DP`. Mekanik yoksa sonuç orantılı tabandır; eşit
 * ağırlıkta `parça sayısı × SLOT_DP`.
 *
 * Her koşul çizim genişliğiyle tekdüze artar (`segmentDrawWidths` her parçayı
 * azalmayan biçimde büyütür); gereken en küçük genişlik ikiye bölme ile
 * bulunur — `segmentDrawWidths`le tutarlı, ona bakan tek doğru kaynak.
 */
export function requiredDrawWidth(segments: readonly WidthSegment[], needs: MechanicalSlotNeeds): number {
  // Taban (§3i-E1): en dar parça SLOT_DP, diğerleri tavanlı oranla. Eşit
  // ağırlıkta `n × SLOT_DP`.
  const weights = segmentDrawWeights(segments);
  const smallest = weights.length > 0 ? Math.min(...weights) : 1;
  const base = SLOT_DP * weights.reduce((sum, weight) => sum + weight / smallest, 0);

  const kinds = segments.map((segment) => segment.kind);
  const glassNeeds = segments
    .map((segment, index) => ({ index, slots: needs.perGlass[segment.id] ?? 0 }))
    .filter((glass) => glass.slots > 0 && kinds[glass.index] === 'glass');
  const largestSlots = Math.max(needs.all, ...glassNeeds.map((glass) => glass.slots));
  if (largestSlots <= 0) return base;

  const satisfiedAt = (drawWidth: number) => {
    const widths = segmentDrawWidths(weights, drawWidth, SLOT_DP);
    if (needs.all > 0 && drawWidth < needs.all * MECH_SLOT_DP) return false;
    return glassNeeds.every((glass) => widths[glass.index] >= glass.slots * MECH_SLOT_DP);
  };

  if (satisfiedAt(base)) return base;

  const cap = Math.max(base, largestSlots * MECH_SLOT_DP) * MAX_DRAW_GROWTH;
  if (!satisfiedAt(cap)) return cap;

  let low = base;
  let high = cap;
  for (let step = 0; step < 40; step += 1) {
    const mid = (low + high) / 2;
    if (satisfiedAt(mid)) high = mid;
    else low = mid;
  }
  return high;
}

/**
 * Pencere kutusunun genişliği, **taban kutu birimiyle** (`canvasPosition`
 * ile aynı birim: 1 = taban kutu genişliği).
 *
 * `max(1, (2 × COLUMN_DP + requiredDrawWidth) / baseBoxDp)`: iki yükseklik
 * sütunu + gereken çizim genişliği (parça başına `SLOT_DP`, mekanikler için
 * cam başına ve (cam yokken) gövde için `m × MECH_SLOT_DP`). `baseBoxDp` o ekranın GERÇEK taban
 * kutu genişliği (`clampWidth(screenWidth, LAYOUT.windowBox)`) — en dar ekrana
 * göre sabit bir taban kullanmak geniş ekranda pencereyi gereğinden ~1,5 kat
 * geniş yapıyordu (cihazda ölçüldü). Birim (`canvasPosition`'daki 1) aynı taban
 * kutu, yani kaydedilen konumların anlamı değişmedi; başka çözünürlükte
 * pencere biraz farklı genişlikte çıkabilir, komşuya binerse sürüklenir.
 * Yükseklik BÜYÜMEZ (taban kutununki kalır).
 */
export function windowWidthUnits(
  win: { widthSegments: readonly WidthSegment[]; productLayers: readonly MechanicalLike[] },
  baseBoxDp: number
): number {
  if (baseBoxDp <= 0) return 1; // taban henüz ölçülmedi: kutu büyütülmez
  const draw = requiredDrawWidth(win.widthSegments, mechanicalSlotNeeds(win.productLayers));
  return Math.max(1, (2 * HEIGHT_COLUMN_WIDTH + draw) / baseBoxDp);
}
