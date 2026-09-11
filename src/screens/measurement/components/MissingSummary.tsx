import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { missingSummaryText, roomMissing } from '../../../domain/missing';
import { useMeasurementStore } from '../../../store/measurementStore';

/** Kehribar `?` rozetinin çapı (tasarım satır 219: `width:20px`). */
const BADGE_SIZE = 22;

/**
 * "N ölçü eksik" özeti (F0-11).
 *
 * **Ton:** hatırlatma, hata değil. Kehribar `eksik-*` seti kullanılıyor,
 * kırmızı/hata tonu değil — isterlerin kendi cümlesi: *"hata tonunda değil
 * hatırlatma tonunda"*. Tasarımın hap biçimi (satır 332-335): `eksik-bg-alt`
 * zemin, yuvarlak kenar, kehribar `?` rozeti, `eksik-dark` metin.
 *
 * **Kapsam seçili oda.** F0-11 "ekran üstünde" diyor; Faz 0'da ekranda o an
 * seçili olan oda var, özet de onun toplamı. Tasarımdaki pencere başına
 * "1 ölçü eksik" satırı ALINMADI — iki yerde iki farklı sayı göstermek
 * hatırlatmayı bulandırır, isterler de tek özet istiyor.
 *
 * Eksik yoksa hiçbir şey çizilmez: "0 ölçü eksik" rozeti isterlerde yok,
 * eklenmedi.
 */
export function MissingSummary() {
  const selectedRoom = useMeasurementStore(
    (state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null
  );

  if (selectedRoom === null) return null;

  const text = missingSummaryText(roomMissing(selectedRoom));
  if (text === null) return null;

  return (
    <View className="flex-row items-center gap-2.5 self-start rounded-full border border-eksik-border bg-eksik-bg-alt px-4 py-2">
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
