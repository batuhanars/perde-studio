import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import type { Room } from '../../../domain/types';

interface RoomRowProps {
  room: Room;
  selected: boolean;
  onSelect: (id: string) => void;
  /**
   * Kaleme dokununca çağrılır. `RoomRow` yeniden adlandırma arayüzünü
   * kendisi açmaz — bu odayı seçip tuval başlığını (`RoomTitle`) düzenleme
   * moduna alma işini `MeasurementScreen` yapar (contract §7b-2: aynı iş
   * iki ayrı yerde iki ayrı kodla yazılmaz, mevcut mekanizma kullanılır).
   */
  onRename: (id: string) => void;
}

/**
 * Tek oda satırı — kaydırılabilir oda listesindeki bir öğe. Seçiliyse görsel
 * olarak belli.
 *
 * **Kalem artık YALNIZ ad düzenler** (G10c, contract §7m — §7b-2'yi ezer).
 * Sahibi 2026-09-14: "Oda listesindeki kalem ikonu sadece başlık düzenleme
 * olsun." Önceki üç seçenekli `Alert` (Adı Değiştir · Odayı Sil · Vazgeç)
 * kalktı; kaleme dokunmak doğrudan odayı seçip ad düzenleme moduna alıyor.
 * Oda silme artık üst barda (G10d, "Odayı Sil") — sık ve zararsız iş (isim
 * düzeltme) ile nadir ve yıkıcı iş (silme) yine aynı dokunuşta değil, ama
 * artık aynı bileşende de değil.
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b).
 */
export function RoomRow({ room, selected, onSelect, onRename }: RoomRowProps) {
  return (
    <Pressable
      onPress={() => onSelect(room.id)}
      className={
        selected
          ? 'flex-row items-center justify-between border-l-4 border-primary bg-primary-light px-3'
          : 'flex-row items-center justify-between border-l-4 border-transparent px-3'
      }
      style={{ minHeight: TOUCH.rowMin, maxHeight: TOUCH.rowMax }}
    >
      <AppText variant="body" className={selected ? 'font-sans-semibold text-primary-dark' : undefined}>
        {room.name}
      </AppText>

      <Pressable
        onPress={() => onRename(room.id)}
        className="items-center justify-center rounded-full"
        style={{ minWidth: TOUCH.rowMin, minHeight: TOUCH.rowMin }}
      >
        {/* `size` ikonun görsel glif boyutu — dokunma hedefi yukarıdaki
            Pressable'ın minWidth/minHeight'i ile ayrı garanti ediliyor
            (contract §4b: ikon boyutu ile dokunma hedefi karıştırılmaz). */}
        <MaterialIcons name="edit" size={18} className="text-text-muted" />
      </Pressable>
    </Pressable>
  );
}
