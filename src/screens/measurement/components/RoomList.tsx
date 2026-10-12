import { ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useReadOnly } from '../readOnlyContext';
import { AddRoomButton } from './AddRoomButton';
import { RoomRow } from './RoomRow';

interface RoomListProps {
  /**
   * "Oda Ekle" tıklandığında çağrılır. Store'un `addRoom()`'unu kendisi
   * çağırmaz — dönen id'yi hangi satırın odaklanacağını bilmek için
   * `MeasurementScreen` kullanır; bu yüzden bağlantıyı `MeasurementScreen` kurar.
   */
  onAddRoom: () => void;
  /**
   * "Oda Ekle" sonrası odaklanması istenen odanın id'si (contract §7b,
   * G10d'de RoomRow'un kendi içine taşındı). `null` iken hiçbir odaklanma
   * isteği yok. `RoomList` her satıra aynen aktarır — yalnız eşleşen satır
   * tepki verir.
   */
  focusRoomId: string | null;
  /** Odaklanma isteği uygulandıktan sonra `MeasurementScreen`'e "tükendi" sinyali. */
  onFocusHandled: () => void;
  /**
   * Bir satırın ⋮ menüsü açılmadan önce çağrılır (G10k, contract §7m) —
   * `MeasurementScreen` bunu tuvaldeki açık tuş takımını kapatmak için
   * kullanıyor. `RoomList` yalnız aktarıyor, her satır aynı callback'i alır.
   */
  onRequestCloseOverlays: () => void;
}

/**
 * Sol oda listesi (F0-1). Kaydırılabilir — 10 odalı bir ev senaryosu gerçek
 * (görüşme notu), sabit yükseklikli liste değil.
 */
export function RoomList({ onAddRoom, focusRoomId, onFocusHandled, onRequestCloseOverlays }: RoomListProps) {
  const readOnly = useReadOnly();
  const rooms = useMeasurementStore((state) => state.rooms);
  const selectedRoomId = useMeasurementStore((state) => state.selectedRoomId);
  const selectRoom = useMeasurementStore((state) => state.selectRoom);

  return (
    <View className="h-full border-r border-line bg-white">
      {/* U1: tasarımın etiket stili (büyük harf, 12/700, .1em), alt çizgi yok. */}
      <View className="px-4 pb-1.5 pt-3">
        <AppText variant="label" className="text-[12px] font-sans-bold leading-none tracking-[0.1em] text-text-label">
          {`Odalar · ${rooms.length}`}
        </AppText>
      </View>

      {/*
        G10m-1 (contract §7m): `ScrollView`'ın `keyboardShouldPersistTaps`
        varsayılanı `"never"` — bir `TextInput` odaktayken dışına dokunmak,
        dokunuşu alttaki `Pressable`'a HİÇ iletmeden yalnız klavyeyi kapatır
        (dokunuş "yutuluyor"). G10l-2 satır içi ad düzenlemesini `onBlur`a
        bağladığı için bu dokunuş commit'i tetikliyordu (klavye kapanınca
        blur olur), ama Oda 2'nin `Pressable`'ındaki `onPress` (`onSelect`)
        hiç ÇAĞRILMIYORDU — commit oluyor, seçim değişmiyor, usta ikinci kez
        dokunmak zorunda kalıyordu. `"handled"`: dokunuş bir dokunulabilir
        alt öğeye (satırın `Pressable`'ı) gidiyorsa klavyeyi otomatik
        KAPATMAZ, dokunuşu ONA iletir — `onPress` çalışır, `selectRoom`
        (G10l-2'den beri `commitEditingRoomName`i kendi içinde çağırıyor)
        commit'i zaten yapıyor. Tek dokunuşta hem commit hem seçim.
      */}
      <ScrollView className="flex-1" contentContainerClassName="px-2.5 pb-2.5 pt-1.5" contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
        {rooms.length === 0 ? (
          <View className="px-0.5 py-3.5">
            <AppText variant="subtitle">Henüz oda eklenmedi.</AppText>
          </View>
        ) : (
          rooms.map((room) => (
            <RoomRow
              key={room.id}
              room={room}
              selected={room.id === selectedRoomId}
              onSelect={selectRoom}
              focusRoomId={focusRoomId}
              onFocusHandled={onFocusHandled}
              onRequestCloseOverlays={onRequestCloseOverlays}
            />
          ))
        )}
      </ScrollView>

      {/* Salt okunur (kilitli sipariş): oda eklenmez (L2). */}
      {!readOnly && <AddRoomButton onPress={onAddRoom} />}
    </View>
  );
}
