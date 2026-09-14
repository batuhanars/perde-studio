import { Alert, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useMeasurementStore } from '../../../store/measurementStore';
import { demoOrderContext } from '../demoOrderContext';
import { MissingSummary } from './MissingSummary';

/** Şerit yüksekliği (tasarım satır 35-52: `height:68px`, contract §7m G10d). */
const TOP_BAR_HEIGHT = 68;
/** "Odayı Sil" düğmesinin yüksekliği (contract §7m: "48 yükseklik"). */
const DELETE_ROOM_BUTTON_HEIGHT = 48;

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
 * **Sağ blok** yalnız seçili oda varken görünür: "N ölçü eksik" hapı
 * (`MissingSummary`, değişmeden buraya taşındı — önce tuvalin üstündeki
 * oda şeridindeydi, o şerit kalktı §7b'yi ezen G10d kararıyla) ve "Odayı
 * Sil" düğmesi. Silme G1c'nin iki adımlı onayını aynen taşıyor — artık
 * geri alınamadığı için (G10b: oda düzeyi eylemler geçmişe girmez) onay
 * metnine bu da eklendi.
 *
 * **Yok (§7c geçerli):** geri oku, çevrimdışı rozeti, "Siparişi Tamamla".
 */
export function TopBar() {
  const selectedRoom = useMeasurementStore(
    (state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null
  );
  const removeRoom = useMeasurementStore((state) => state.removeRoom);

  function handleDeleteRoomPress() {
    if (selectedRoom === null) return;
    Alert.alert(
      'Oda silinsin mi?',
      `"${selectedRoom.name}" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Odayı Sil', style: 'destructive', onPress: () => removeRoom(selectedRoom.id) },
      ]
    );
  }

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

          <Pressable
            onPress={handleDeleteRoomPress}
            accessibilityLabel="Odayı Sil"
            className="flex-row items-center gap-1.5 rounded-xl border border-danger-border bg-danger-bg px-3.5"
            style={{ height: DELETE_ROOM_BUTTON_HEIGHT }}
          >
            <MaterialIcons name="delete" size={18} className="text-danger-fg" />
            <AppText variant="body" className="font-sans-bold text-[15px] text-danger-fg">
              Odayı Sil
            </AppText>
          </Pressable>
        </View>
      )}
    </View>
  );
}
