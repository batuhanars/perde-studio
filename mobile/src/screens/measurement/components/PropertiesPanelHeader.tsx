import { Pressable, View } from 'react-native';

import { AppAlert } from '../../../store/alertStore';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { useReadOnly } from '../readOnlyContext';
import { NoteMenuButton } from './NoteMenuButton';
import type { Window } from '@shared/domain/types';

/** Şerit yüksekliği (tasarım satır 361-365: `height:56px`). */
const HEADER_HEIGHT = 56;
/** Çöp kutusu düğmesinin ölçüsü (contract §7m: "44x44"). */
const DELETE_BUTTON_SIZE = 44;

interface PropertiesPanelHeaderProps {
  win: Window;
  onDelete: () => void;
  /** ⋮ menüsünden pencere notu (§3h). */
  onOpenNote: () => void;
}

/**
 * Sağ panelin başlık satırı — seçili pencerenin adı + "Pencereyi Sil"
 * (G10c, contract §7m). Pencere silme Faz 0'da daha önce hiç yoktu.
 *
 * Tasarımdan (`Perde Olcu Ekrani.dc.html` satır 361-365): 56 yükseklik, iç
 * boşluk `0 14 0 30`, altında `1px` ayraç. Solda pencerenin adı — ustanın
 * verdiği bir isim yok, tasarımın kendi deseni gibi **sıra numarasından**
 * üretilir ("Pencere N" = `sortIndex + 1`). Sağda 44x44 çöp kutusu
 * düğmesi: köşe 10, `danger-border` kenar, `danger-bg` zemin, `danger-fg`
 * ikon (contract §4b: hex bileşene yazılmaz, token `tailwind.config.js`'te).
 *
 * **Tek adımlı onay** — oda silmenin aksine (artık geri alınamıyor, G10c)
 * pencere silme geri alınabilir (G10b, `removeWindow` `mutate()`den geçer).
 * Yanlış dokunuş "Geri Al" ile telafi edilebildiği için ikinci bir onay
 * adımı gerekmiyor.
 */
export function PropertiesPanelHeader({ win, onDelete, onOpenNote }: PropertiesPanelHeaderProps) {
  const readOnly = useReadOnly();
  function handleDeletePress() {
    AppAlert.alert(
      'Pencereyi Sil',
      'Bu pencere ve içindeki tüm ölçüler, perdeler silinecek.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: onDelete },
      ]
    );
  }

  return (
    <View
      className="flex-row items-center justify-between border-b border-line pl-[30px] pr-3.5"
      style={{ height: HEADER_HEIGHT }}
    >
      <AppText variant="body" className="font-sans-bold text-xl text-text">
        Pencere {win.sortIndex + 1}
      </AppText>

      <View className="flex-row items-center gap-1">
      <NoteMenuButton note={win.note} onOpenNote={onOpenNote} accessibilityLabel="Pencere seçenekleri" />

      {!readOnly && (
        <Pressable
          onPress={handleDeletePress}
          accessibilityLabel="Pencereyi Sil"
          className="items-center justify-center rounded-[10px] border border-danger-border bg-danger-bg"
          style={{ width: DELETE_BUTTON_SIZE, height: DELETE_BUTTON_SIZE }}
        >
          <MaterialIcons name="delete" size={20} className="text-danger-fg" />
        </Pressable>
      )}
      </View>
    </View>
  );
}
