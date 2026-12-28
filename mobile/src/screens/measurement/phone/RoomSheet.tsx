import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { roomMissing } from '@shared/domain/missing';
import type { Room } from '@shared/domain/types';
import { windowCountLabel } from '@shared/domain/window';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH, withBottomInset } from '../../../theme/layout';

interface RoomSheetProps {
  rooms: readonly Room[];
  selectedRoomId: string | null;
  onSelect: (roomId: string) => void;
  onAdd: () => void;
  onClose: () => void;
}

/** Alttan açılan oda listesi: pencere ve eksik sayısı, en altta "Oda Ekle". */
export function RoomSheet({ rooms, selectedRoomId, onSelect, onAdd, onClose }: RoomSheetProps) {
  const insetBottom = useSafeAreaInsets().bottom;
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable
          onPress={onClose}
          accessibilityLabel="Kapat"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14, 32, 31, 0.4)' }}
        />
        <View className="max-h-[80%] rounded-t-[18px] bg-white px-3 pt-3" style={{ paddingBottom: withBottomInset(12, insetBottom) }}>
          <AppText variant="title" className="mb-2 ml-1 text-[19px]">
            Odalar
          </AppText>
          <ScrollView>
            {rooms.map((room) => {
              const missing = roomMissing(room).measurements;
              return (
                <Pressable
                  key={room.id}
                  onPress={() => onSelect(room.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: room.id === selectedRoomId }}
                  className={`flex-row items-center gap-3 rounded-lg px-3 ${room.id === selectedRoomId ? 'bg-primary-light' : ''}`}
                  style={{ height: TOUCH.buttonMax }}
                >
                  <AppText numberOfLines={1} className="shrink font-sans-semibold text-[18px]">
                    {room.name}
                  </AppText>
                  <AppText className={`ml-auto text-[14px] ${missing > 0 ? 'text-eksik-hint' : 'text-text-muted'}`}>
                    {missing > 0 ? `${windowCountLabel(room.windows.length)} · ${missing} eksik` : windowCountLabel(room.windows.length)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            className="mt-2 items-center justify-center rounded-lg border-[1.5px] border-dashed border-add-border bg-add-bg"
            style={{ height: TOUCH.buttonMin }}
          >
            <AppText className="font-sans-semibold text-[16px] text-primary">+ Oda Ekle</AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
