import { View } from 'react-native';

import { AppText } from '../ui/AppText';

/** Kehribar `?` rozetinin çapı (tasarım satır 219: `width:20px`). */
const BADGE_SIZE = 22;

interface MissingPillProps {
  /** Hazır biçimlendirilmiş metin (ör. "3 ölçü eksik") — biçimlendirme çağıranın işi. */
  text: string;
}

/**
 * "N ölçü eksik" hapı (F0-11) — saf sunum bileşeni. Detaylı ölçü ekranının
 * `TopBar`ı ve Hızlı Ölçü ekranı aynı hapı kullanacağı için (contract §10f:
 * "detaylı ekrandaki hapının aynı bileşeni") Tur 2b'de `src/components/shared/`e
 * çıkarıldı. Metni hesaplamak (hangi oda/grup, kaç ölçü eksik) çağıranın
 * işi — bu bileşen yalnız görseli çizer.
 *
 * **Ton:** hatırlatma, hata değil. Kehribar `eksik-*` seti kullanılıyor,
 * kırmızı/hata tonu değil — isterlerin kendi cümlesi: *"hata tonunda değil
 * hatırlatma tonunda"*. Tasarımın hap biçimi (satır 332-335): `eksik-bg-alt`
 * zemin, yuvarlak kenar, kehribar `?` rozeti, `eksik-dark` metin.
 *
 * Eksik yoksa çağıran taraf bu bileşeni hiç render etmez (`null` metin
 * durumu çağıranın kendi kararı) — "0 ölçü eksik" rozeti isterlerde yok.
 */
export function MissingPill({ text }: MissingPillProps) {
  return (
    <View className="flex-row items-center gap-2.5 rounded-full border border-eksik-border bg-eksik-bg-alt px-4 py-2">
      <View
        className="items-center justify-center rounded-full bg-eksik-border"
        style={{ width: BADGE_SIZE, height: BADGE_SIZE }}
      >
        <AppText variant="measurement" className="font-num-bold text-[15px] text-white">
          ?
        </AppText>
      </View>
      <AppText variant="body" className="font-sans-semibold text-[15px] text-eksik-dark">
        {text}
      </AppText>
    </View>
  );
}
