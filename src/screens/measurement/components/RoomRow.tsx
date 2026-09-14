import { useEffect } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Room } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { useInlineTextEdit } from '../hooks/useInlineTextEdit';

interface RoomRowProps {
  room: Room;
  selected: boolean;
  onSelect: (id: string) => void;
  /**
   * "Oda Ekle" sonrası odaklanması istenen odanın id'si (contract §7b,
   * G10d'de taşındı: eskiden `RoomTitle`e gidiyordu, artık satırın kendi
   * içindeki düzenleyiciye gidiyor). `null` iken hiçbir odaklanma isteği yok.
   */
  focusRoomId: string | null;
  /** Odaklanma isteği uygulandıktan sonra `MeasurementScreen`'e "tükendi" sinyali. */
  onFocusHandled: () => void;
}

/**
 * Tek oda satırı — kaydırılabilir oda listesindeki bir öğe. Seçiliyse görsel
 * olarak belli.
 *
 * **Ad düzenleme artık satırın kendi içinde** (G10d, contract §7m — §7b'yi
 * ezer). Üst bar geldiğinde oda adı iki yerde görünecekti (tuvalin üstündeki
 * ayrı şerit + burada); §7c'nin "düzenlenebilir olan kazanır" kuralı ve
 * kalemin zaten "ad düzenleme" yapması, düzenlenebilir yeri buraya
 * bağlıyor. `RoomTitle.tsx` bu yüzden kalktı; durum makinesi
 * `useInlineTextEdit`te (iki kullanım yerinin ortak deseni).
 *
 * **Kalem artık YALNIZ ad düzenler** (G10c, contract §7m — §7b-2'yi ezer).
 * Kaleme dokunmak odayı SEÇER ve satırı doğrudan düzenleme moduna alır —
 * oda başka bir satır seçiliyken de düzenlenebilsin diye. Oda silme üst
 * barda (G10d, "Odayı Sil").
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b).
 */
export function RoomRow({ room, selected, onSelect, focusRoomId, onFocusHandled }: RoomRowProps) {
  const renameRoom = useMeasurementStore((state) => state.renameRoom);
  const {
    editing,
    draft,
    setDraft,
    selectAllOnFocus,
    inputRef,
    start,
    startWithSelectAll,
    finish,
    handleInputLayout,
  } = useInlineTextEdit({
    value: room.name,
    onCommit: (value) => renameRoom(room.id, value),
  });

  // "Oda Ekle" sonrası otomatik odaklanma — yalnız bu satır hedefse.
  // `addRoom()` yeni odayı zaten seçili yapıyor, burada ayrıca `onSelect`
  // çağrılmıyor.
  useEffect(() => {
    if (focusRoomId === room.id) {
      startWithSelectAll();
      onFocusHandled();
    }
  }, [focusRoomId, room.id]);

  function handlePencilPress() {
    onSelect(room.id);
    // Elle dokunarak girilen düzenleme: metin seçili GELMEZ (contract §7m,
    // G1b'nin ayrımı) — `start()`, `startWithSelectAll()` değil.
    start();
  }

  return (
    <View
      className={
        selected
          ? 'flex-row items-center justify-between border-l-4 border-primary bg-primary-light px-3'
          : 'flex-row items-center justify-between border-l-4 border-transparent px-3'
      }
      style={{ minHeight: TOUCH.rowMin, maxHeight: TOUCH.rowMax }}
    >
      {editing ? (
        <TextInput
          ref={inputRef}
          value={draft}
          onChangeText={setDraft}
          onBlur={finish}
          onSubmitEditing={finish}
          onLayout={handleInputLayout}
          returnKeyType="done"
          selectTextOnFocus={selectAllOnFocus}
          className="flex-1 font-sans-semibold text-base text-text"
        />
      ) : (
        <Pressable onPress={() => onSelect(room.id)} className="h-full flex-1 justify-center" hitSlop={4}>
          <AppText variant="body" className={selected ? 'font-sans-semibold text-primary-dark' : undefined}>
            {room.name}
          </AppText>
        </Pressable>
      )}

      {!editing && (
        <Pressable
          onPress={handlePencilPress}
          className="items-center justify-center rounded-full"
          style={{ minWidth: TOUCH.rowMin, minHeight: TOUCH.rowMin }}
        >
          {/* `size` ikonun görsel glif boyutu — dokunma hedefi yukarıdaki
              Pressable'ın minWidth/minHeight'i ile ayrı garanti ediliyor
              (contract §4b: ikon boyutu ile dokunma hedefi karıştırılmaz). */}
          <MaterialIcons name="edit" size={18} className="text-text-muted" />
        </Pressable>
      )}
    </View>
  );
}
