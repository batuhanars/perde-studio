import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement } from '../../../domain/measurement';
import type { Measurement } from '../../../domain/types';
import { TOUCH } from '../../../theme/layout';

/** Kutunun alt sınır genişliği (tasarım satır 116: `min-width:52px`). */
export const CHIP_MIN_WIDTH = 52;

/**
 * Seçim halkasının kutunun her iki yanında kapladığı ek genişlik: 2px kenar +
 * 2px iç boşluk (`border-2 p-0.5`), iki yan için toplam 8. Halka seçili
 * olmayan kutuda da SAYDAM olarak çizilir (yer değiştirmesin diye), bu yüzden
 * her zaman yer kaplar — yerleşim hesabı yapan taraf bunu eklemek zorunda.
 */
export const CHIP_RING_WIDTH = 8;

/** Kutunun halkasıyla birlikte kapladığı en küçük genişlik. */
export const CHIP_MIN_OUTER_WIDTH = CHIP_MIN_WIDTH + CHIP_RING_WIDTH;

/** Vurgu şeridinin kalınlığı (tasarım satır 116/149: `3px solid #7FB6B0`). */
const ACCENT_THICKNESS = 3;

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

interface MeasurementChipProps {
  value: Measurement;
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
}

/**
 * Tuvaldeki tek ölçü kutusu — hem genişlik parçası hem yükseklik noktası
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
export function MeasurementChip({ value, accent, numberSize, selected }: MeasurementChipProps) {
  const empty = value === null;

  return (
    <View className={selected ? 'rounded-lg border-2 border-primary p-0.5' : 'rounded-lg border-2 border-transparent p-0.5'}>
      <View
        className={
          empty
            ? 'items-center justify-center rounded-[10px] border-2 border-eksik-border bg-eksik-bg px-2'
            : 'items-center justify-center rounded-lg border border-chip-border bg-white px-2'
        }
        style={
          empty
            ? { minWidth: CHIP_MIN_WIDTH, minHeight: TOUCH.rowMin }
            : {
                minWidth: CHIP_MIN_WIDTH,
                minHeight: TOUCH.rowMin,
                // Vurgu şeridi: tek kenarın kalınlığı ve rengi değişir,
                // diğer üç kenar className'den gelen 1px `chip-border`
                // olarak kalır. Boş (kehribar) kutuda tasarımda vurgu yok.
                borderBottomWidth: accent === 'bottom' ? ACCENT_THICKNESS : undefined,
                borderBottomColor: accent === 'bottom' ? '#7FB6B0' : undefined,
                borderLeftWidth: accent === 'left' ? ACCENT_THICKNESS : undefined,
                borderLeftColor: accent === 'left' ? '#7FB6B0' : undefined,
                // Tasarım: `box-shadow:0 1px 2px rgba(20,32,31,.06)`. Hedef
                // Android olduğu için `elevation` de veriliyor.
                shadowColor: '#14201F',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 2,
                elevation: 1,
              }
        }
      >
        <AppText
          variant="measurement"
          className={empty ? EMPTY_NUMBER_CLASSES[numberSize] : NUMBER_CLASSES[numberSize]}
        >
          {formatMeasurement(value)}
        </AppText>
      </View>
    </View>
  );
}
