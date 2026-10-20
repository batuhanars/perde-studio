import { type ViewStyle, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement } from '../../../domain/measurement';
import type { Measurement } from '../../../domain/types';
import { CHIP_COLORS } from '../../../theme/chipColors';
import { TOUCH } from '../../../theme/layout';
import { CHIP_MIN_WIDTH } from '../../../theme/windowWidth';

/** Vurgu şeridinin kalınlığı (tasarım satır 116/149: `3px solid #8B98A7`). */
const ACCENT_THICKNESS = 3;

/** Dolu kutunun vurgusuz üç kenarının kalınlığı (tasarım: `1px chip-border`). */
const FILLED_BORDER_WIDTH = 1;

/** Boş (kehribar) kutunun dört kenarının kalınlığı (tasarım: `2px eksik-border`). */
const EMPTY_BORDER_WIDTH = 2;

/**
 * Kutunun kenar/gölge stili — dolu ve boş durum İKİSİ de burada, TEK
 * fonksiyonda üretiliyor (G10i-1, contract §7m: "sahibi buldu" gerilemesi).
 *
 * Kök neden (PM tespiti, cihazda doğrulandı): önceki kod dolu durumda
 * `borderBottomWidth/Color` (ya da `Left`) + `elevation`/`shadow*`ı inline
 * veriyordu, boş durumda bu alanları HİÇ vermiyordu (`undefined` ya da
 * obje dışı). Android native tarafı stil değişince eksik bırakılan kenar
 * özelliğini SIFIRLAMIYOR — dolu hâlin kenar genişliği/gölgesi boş kutuya
 * (ölçü silinince) taşıyordu. Kural: durum değişince görünümü değişen HER
 * kenar özelliği (dört kenarın genişliği + rengi, `elevation`, `shadowOpacity`)
 * iki durumda da AÇIKÇA verilir — burada ikisi de aynı obje şeklinde,
 * hiçbiri atlanmadan dönüyor.
 *
 * Kenar kalınlık/renkleri TEK kaynaktan (buradan, inline) geliyor —
 * `MeasurementChip`in className'i artık kenar rengi/genişliği taşımıyor,
 * aynı özelliği iki yerden vermek (className + inline) az önceki gerilemenin
 * bir başka biçimi olurdu.
 */
function getChipStyle(empty: boolean, accent: 'bottom' | 'left'): ViewStyle {
  const base: ViewStyle = { minWidth: CHIP_MIN_WIDTH, minHeight: TOUCH.rowMin };

  if (empty) {
    return {
      ...base,
      borderTopWidth: EMPTY_BORDER_WIDTH,
      borderRightWidth: EMPTY_BORDER_WIDTH,
      borderBottomWidth: EMPTY_BORDER_WIDTH,
      borderLeftWidth: EMPTY_BORDER_WIDTH,
      borderTopColor: CHIP_COLORS.emptyBorder,
      borderRightColor: CHIP_COLORS.emptyBorder,
      borderBottomColor: CHIP_COLORS.emptyBorder,
      borderLeftColor: CHIP_COLORS.emptyBorder,
      // Boş kutuda tasarımda gölge yok — `elevation`/`shadowOpacity` sıfır,
      // ama alan yine de AÇIKÇA veriliyor (kural budur, eksik bırakılmaz).
      shadowColor: CHIP_COLORS.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0,
      shadowRadius: 2,
      elevation: 0,
    };
  }

  return {
    ...base,
    borderTopWidth: FILLED_BORDER_WIDTH,
    borderRightWidth: FILLED_BORDER_WIDTH,
    borderBottomWidth: accent === 'bottom' ? ACCENT_THICKNESS : FILLED_BORDER_WIDTH,
    borderLeftWidth: accent === 'left' ? ACCENT_THICKNESS : FILLED_BORDER_WIDTH,
    borderTopColor: CHIP_COLORS.border,
    borderRightColor: CHIP_COLORS.border,
    borderBottomColor: accent === 'bottom' ? CHIP_COLORS.accent : CHIP_COLORS.border,
    borderLeftColor: accent === 'left' ? CHIP_COLORS.accent : CHIP_COLORS.border,
    // Tasarım: `box-shadow:0 1px 2px rgba(20,32,31,.06)`. Hedef Android
    // olduğu için `elevation` de veriliyor.
    shadowColor: CHIP_COLORS.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  };
}

/**
 * Sayı boyutları. `lg` tasarımın genişlik kutusundan birebir (satır 117:
 * `font-size:28px`). `md` tasarımda 26 (satır 155) ama burada 22 — gerekçe
 * `HeightColumn` JSDoc'unda: tasarımın yükseklik sayısı DİK yazıldığı için
 * 26px'in genişliği sorun değil, yatay yazıldığında sütuna sığmıyor.
 */
const NUMBER_CLASSES = {
  lg: 'font-num-semibold text-[28px]',
  md: 'font-num-semibold text-[22px]',
} as const;

const EMPTY_NUMBER_CLASSES = {
  lg: 'font-num-bold text-[28px] text-eksik-text',
  md: 'font-num-bold text-[22px] text-eksik-text',
} as const;

/** Nötr boş çipin `?` yazısı: normal sayı boyutu, `text-muted` (eksik değil, isteğe bağlı). */
const NEUTRAL_EMPTY_NUMBER_CLASSES = {
  lg: 'font-num-semibold text-[28px] text-text-muted',
  md: 'font-num-semibold text-[22px] text-text-muted',
} as const;

interface MeasurementChipProps {
  value: Measurement;
  /**
   * Boş (`null`) çipin tonu (§3g-4/1). `amber` (varsayılan): eksik ölçü
   * kehribarı. `neutral`: isteğe bağlı ölçü — boşken `?` gösterir (kural 1)
   * ama dolu çip stilinde (beyaz zemin, `chip-border`, vurgu şeridi) ve
   * `text-muted` yazıyla; eksik sayımına girmeyen alanlar için (tül).
   */
  tone?: 'amber' | 'neutral';
  /**
   * Vurgu şeridinin hangi kenarda olduğu. Tasarım genişlikte ALTA, yükseklikte
   * SOLA koyuyor — şerit her iki durumda da ölçünün hangi eksende okunacağını
   * gösteriyor (alt şerit: üst kenar boyunca genişlik; sol şerit: sol kenar
   * boyunca yükseklik).
   */
  accent: 'bottom' | 'left';
  numberSize: keyof typeof NUMBER_CLASSES;
  /** Tuş takımıyla şu an bu alan mı düzenleniyor (görsel seçim halkası). */
  selected: boolean;
  /**
   * Değer elle girilmedi, pencereden geliyor (Teslim Revize B-c, B-d): sayı
   * soluk metin renginde, altında küçük `pencereden` yazar.
   */
  fromWindow?: boolean;
}

/**
 * Tuvaldeki tek ölçü kutusu — hem genişlik parçası hem pencere yüksekliği
 * bunu kullanır (contract §7e "sayı kutusu stili").
 *
 * İki durum var ve ikisi farklı görsel dil konuşuyor:
 * - **Dolu:** beyaz zemin, `chip-border` kenar, `chip-accent` vurgu şeridi,
 *   hafif gölge (tasarım satır 116).
 * - **Boş (`null`):** kehribar `eksik-*` seti, `?` (F0-6; tasarım satır 214).
 *   Hata kırmızısı DEĞİL — eksik ölçü hata değil hatırlatma.
 *
 * Neden ayrı dosya: G3'te yalnız genişlik çipi vardı ve `WindowFrame`in
 * içinde duruyordu; G5b yükseklikleri getirince aynı kutu ikinci kez gerekti.
 * Kopyalamak yerine buraya alındı — "dolu ölçü şöyle görünür" kuralı tek
 * yerde dursun, G6'nın ürün ölçüsü geldiğinde değişecek yer yine tek olsun.
 *
 * Bu component SAF GÖRSELDİR, dokunma bilmez — `Pressable` sarmalayıcı ve
 * `measureInWindow` ölçümü (tuş takımının konumu için, contract §7f) çağıran
 * taraftadır. Dokunma hedefi (F0-10) kutunun kendi en az 52x44 ölçüsünden gelir.
 */
export function MeasurementChip({ value, tone = 'amber', accent, numberSize, selected, fromWindow = false }: MeasurementChipProps) {
  const empty = value === null;
  // Kehribar boş görünüm yalnız `amber` tonda; nötr boş çip dolu çip kalıbını kullanır.
  const amberEmpty = empty && tone === 'amber';

  return (
    <View className={selected ? 'rounded-lg border-2 border-primary p-0.5' : 'rounded-lg border-2 border-transparent p-0.5'}>
      <View
        className={
          amberEmpty
            ? 'items-center justify-center rounded-[10px] bg-eksik-bg px-2'
            : 'items-center justify-center rounded-lg bg-white px-2'
        }
        style={getChipStyle(amberEmpty, accent)}
      >
        <AppText
          variant="measurement"
          className={
            amberEmpty
              ? EMPTY_NUMBER_CLASSES[numberSize]
              : empty || fromWindow
                ? NEUTRAL_EMPTY_NUMBER_CLASSES[numberSize]
                : NUMBER_CLASSES[numberSize]
          }
        >
          {formatMeasurement(value)}
        </AppText>
        {fromWindow && (
          <AppText variant="body" className="text-[11px] font-sans-semibold text-text-muted">
            pencereden
          </AppText>
        )}
      </View>
    </View>
  );
}
