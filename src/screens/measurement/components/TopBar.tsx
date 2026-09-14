import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { demoOrderContext } from '../demoOrderContext';
import { MissingSummary } from './MissingSummary';

/** Şerit yüksekliği (tasarım satır 35-52: `height:68px`, contract §7m G10d). */
const TOP_BAR_HEIGHT = 68;

/**
 * Üst bar (G10d, contract §7m — §7c'yi kısmen ezer). Tam genişlik: üç
 * panelin ÜSTÜNDE durur, sol paneli de kapsar — `MeasurementScreen`
 * bu yüzden bunu üç parçalı satırın dışına, en üste koyuyor.
 *
 * **Sol blok temsili ve SALT OKUNUR** — sahibi önce "düzenlenebilir dosya
 * adı" istedi, aynı gün düzeltti: "ölçü ekranında sipariş oluşmaz, o başka
 * ekranın işi." Müşteri adı `demoOrderContext`ten (açıkça geçici sabit,
 * bkz. o dosyanın JSDoc'u); sipariş akışı ekranları gelince gerçek
 * siparişe bağlanacak. Dokunma yok, düzenleme yok.
 *
 * **Sağ blok yalnız "N ölçü eksik" hapı** (`MissingSummary`, seçili oda
 * varken görünür). **"Odayı Sil" düğmesi G10k'de kalktı** (contract §7m —
 * G10c'nin kararını ezer): sahibi fark etti, oraya ileride "Siparişi
 * Tamamla" gelecek, oda silme oraya ait değil. Silme artık oda satırındaki
 * ⋮ menüsünde (`RoomRow`/`RoomMenu`) — onay mantığı da oraya taşındı, iki
 * yerde tekrarlanmıyor.
 *
 * **Yok (§7c geçerli):** geri oku, çevrimdışı rozeti, "Siparişi Tamamla".
 */
export function TopBar() {
  const selectedRoom = useMeasurementStore(
    (state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null
  );

  const subtitle = selectedRoom === null ? 'Ölçü alınıyor' : `Ölçü alınıyor · ${selectedRoom.name}`;

  return (
    <View
      className="flex-row items-center justify-between border-b border-line-strong bg-surface px-5"
      style={{ height: TOP_BAR_HEIGHT }}
    >
      <View className="flex-1 justify-center gap-px pr-3">
        <AppText variant="body" className="font-sans-bold text-[22px] text-text" numberOfLines={1}>
          {demoOrderContext.customerName}
        </AppText>
        <AppText variant="body" className="font-sans-medium text-[13px] text-text-muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>

      {selectedRoom !== null && (
        <View className="flex-row items-center gap-3">
          <MissingSummary />
        </View>
      )}
    </View>
  );
}
