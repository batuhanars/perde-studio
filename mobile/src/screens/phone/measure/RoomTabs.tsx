import { Pressable, ScrollView, View } from 'react-native';

import { roomMissing } from '@shared/domain/missing';
import type { Room } from '@shared/domain/types';
import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

interface RoomTabsProps {
  rooms: readonly Room[];
  selectedRoomId: string | null;
  readOnly: boolean;
  onTap: (room: Room) => void;
  onAdd: () => void;
}

/** Oda sekmeleri; eksik ölçüsü olan odada kehribar nokta. Seçili sekmeye dokunmak odayı düzenler. */
export function RoomTabs({ rooms, selectedRoomId, readOnly, onTap, onAdd }: RoomTabsProps) {
  return (
    <View className="border-b border-line bg-white">
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}
      >
        {rooms.map((room) => {
          const selected = room.id === selectedRoomId;
          const missing = room.windows.length === 0 || roomMissing(room).measurements > 0;
          return (
            <Pressable
              key={room.id}
              onPress={() => onTap(room)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityHint={missing ? 'eksik ölçü var' : undefined}
              className={`flex-row items-center justify-center gap-2 rounded-full px-4 ${selected ? 'bg-primary' : 'border border-line bg-surface'}`}
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText className={`font-sans-bold text-[15px] ${selected ? 'text-white' : 'text-text'}`}>{room.name}</AppText>
              {missing && <View className="rounded-full bg-eksik-text" style={{ width: 8, height: 8 }} />}
            </Pressable>
          );
        })}
        {!readOnly && (
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            className="items-center justify-center rounded-full border-[1.5px] border-dashed border-add-border bg-add-bg px-4"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText className="font-sans-bold text-[15px] text-primary">+ Oda</AppText>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}
