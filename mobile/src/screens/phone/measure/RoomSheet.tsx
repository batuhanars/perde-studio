import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ROOM_NAME_PRESETS } from '@shared/domain/quickMeasure';
import { normalizeRoomName, roomHasContent } from '@shared/domain/structureEdits';
import type { Room } from '@shared/domain/types';
import { AppAlert } from '../../../store/alertStore';
import { placeholder } from '../../../lib/placeholder';
import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

interface RoomSheetProps {
  /** `null`: oda ekleme; değilse o odayı düzenleme. */
  room: Room | null;
  onClose: () => void;
  onAdd: (name: string) => void;
  onRename: (roomId: string, name: string) => void;
  onRemove: (roomId: string) => void;
}

export function RoomSheet({ room, onClose, onAdd, onRename, onRemove }: RoomSheetProps) {
  const [name, setName] = useState(room?.name ?? '');

  function submit() {
    if (normalizeRoomName(name) === null) return;
    if (room === null) onAdd(name);
    else if (name.trim() !== room.name) onRename(room.id, name);
    onClose();
  }

  function remove(target: Room) {
    const run = () => {
      onRemove(target.id);
      onClose();
    };
    if (!roomHasContent(target)) return run();
    AppAlert.alert('Oda silinsin mi?', `"${target.name}" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek. Bu işlem geri alınamaz.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Odayı Sil', style: 'destructive', onPress: run },
    ]);
  }

  return (
    <BottomSheet title={room === null ? 'Oda Ekle' : 'Adını Değiştir'} onClose={onClose}>
      {room === null && (
        <View className="flex-row flex-wrap gap-2">
          {ROOM_NAME_PRESETS.map((preset) => (
            <Pressable
              key={preset}
              onPress={() => {
                onAdd(preset);
                onClose();
              }}
              accessibilityRole="button"
              className="items-center justify-center rounded-full border border-line bg-white px-4"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText className="font-sans-semibold text-[15px]">{preset}</AppText>
            </Pressable>
          ))}
        </View>
      )}
      <PhoneTextField
        label={room === null ? 'Başka bir ad' : 'Oda adı'}
        value={name}
        onChangeText={setName}
        {...placeholder('Örn. Çalışma Odası')}
        onSubmitEditing={submit}
        autoCapitalize="words"
      />
      <PhoneButton label={room === null ? 'Ekle' : 'Kaydet'} disabled={normalizeRoomName(name) === null} onPress={submit} />
      {room !== null && <PhoneButton label="Odayı Sil" tone="danger" onPress={() => remove(room)} />}
    </BottomSheet>
  );
}
