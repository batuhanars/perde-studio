import { Alert, Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import type { Room } from '../../../domain/types';

interface RoomRowProps {
  room: Room;
  selected: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  /**
   * "Adı Değiştir" seçildiğinde çağrılır. `RoomRow` yeniden adlandırma
   * arayüzünü kendisi açmaz — bu odayı seçip tuval başlığını (`RoomTitle`)
   * düzenleme moduna alma işini `MeasurementScreen` yapar (contract §7b-2:
   * aynı iş iki ayrı yerde iki ayrı kodla yazılmaz, mevcut mekanizma
   * kullanılır).
   */
  onRename: (id: string) => void;
}

/**
 * Tek oda satırı — kaydırılabilir oda listesindeki bir öğe. Seçiliyse görsel
 * olarak belli.
 *
 * Sağdaki kalem ikonu (contract §7b-2, sahibi kararı 2026-09-10): sık ve
 * zararsız iş (isim düzeltme) ile nadir ve yıkıcı iş (silme) artık aynı
 * dokunuşta değil. Kalem tek dokunuşla siLMEZ — üç seçenekli bir `Alert`
 * açar; silme ikinci bir onay ister ve onay metni neyin gideceğini söyler.
 * Özel bir menü component'i yazılmadı, RN'in kendi `Alert`'i kullanıldı.
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b) —
 * Unicode karakter (`✎`) kullanılmıyor, çünkü ağırlığı/dolgusu cihazdan
 * cihaza değişiyor ve sahibi içi dolu bir kalem istedi.
 */
export function RoomRow({ room, selected, onSelect, onDelete, onRename }: RoomRowProps) {
  function handlePencilPress() {
    Alert.alert(room.name, 'İsmini değiştirebilir ya da bu odayı silebilirsiniz.', [
      { text: 'Adı Değiştir', onPress: () => onRename(room.id) },
      { text: 'Odayı Sil', style: 'destructive', onPress: confirmDelete },
      { text: 'Vazgeç', style: 'cancel' },
    ]);
  }

  function confirmDelete() {
    Alert.alert(
      'Oda silinsin mi?',
      `"${room.name}" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Odayı Sil', style: 'destructive', onPress: () => onDelete(room.id) },
      ]
    );
  }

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
        onPress={handlePencilPress}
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
