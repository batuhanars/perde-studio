import { ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { AddRoomButton } from './AddRoomButton';
import { RoomRow } from './RoomRow';

interface RoomListProps {
  /**
   * "Oda Ekle" tıklandığında çağrılır. Store'un `addRoom()`'unu kendisi
   * çağırmaz — dönen id'yi orta bölgedeki başlığın (`RoomTitle`) odaklanması
   * için `MeasurementScreen` kullanır; bu yüzden bağlantıyı `MeasurementScreen`
   * kurar, `RoomList` `RoomTitle`'ı tanımaz.
   */
  onAddRoom: () => void;
  /**
   * Bir odanın "Adı Değiştir" seçeneği seçildiğinde çağrılır (contract
   * §7b-2). Aynı sebeple `MeasurementScreen`'den geliyor: odayı seçip tuval
   * başlığını odaklama işi orada, tek yerde yapılıyor.
   */
  onRename: (id: string) => void;
}

/**
 * Sol oda listesi (F0-1). Kaydırılabilir — 10 odalı bir ev senaryosu gerçek
 * (görüşme notu), sabit yükseklikli liste değil.
 */
export function RoomList({ onAddRoom, onRename }: RoomListProps) {
  const rooms = useMeasurementStore((state) => state.rooms);
  const selectedRoomId = useMeasurementStore((state) => state.selectedRoomId);
  const removeRoom = useMeasurementStore((state) => state.removeRoom);
  const selectRoom = useMeasurementStore((state) => state.selectRoom);

  return (
    <View className="h-full border-r border-line bg-surface">
      <View className="border-b border-line px-3 py-3">
        <AppText variant="title">Odalar · {rooms.length}</AppText>
      </View>

      <ScrollView className="flex-1" contentContainerClassName="py-1">
        {rooms.length === 0 ? (
          <View className="px-3 py-4">
            <AppText variant="subtitle">Henüz oda eklenmedi.</AppText>
          </View>
        ) : (
          rooms.map((room) => (
            <RoomRow
              key={room.id}
              room={room}
              selected={room.id === selectedRoomId}
              onSelect={selectRoom}
              onDelete={removeRoom}
              onRename={onRename}
            />
          ))
        )}
      </ScrollView>

      <AddRoomButton onPress={onAddRoom} />
    </View>
  );
}
