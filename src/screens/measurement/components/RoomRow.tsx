import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Room } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { useInlineTextEdit } from '../hooks/useInlineTextEdit';
import type { Rect } from './keypadPosition';
import { RoomMenu } from './RoomMenu';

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
  /**
   * ⋮ menüsü açılmadan ÖNCE çağrılır (G10k, contract §7m: "Menü açılırken
   * açık satır içi düzenleme ya da tuş takımı varsa önce onlar kapanır").
   * Tuş takımı bu satırın bilmediği ayrı bir component ağacında
   * (`CanvasContent`) yaşıyor — `MeasurementScreen` bunu oraya kapatma
   * sinyali olarak iletiyor. Satır içi ad düzenlemesi ayrıca
   * `Keyboard.dismiss()` ile kapatılıyor (bkz. `handleMorePress`).
   */
  onRequestCloseOverlays: () => void;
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
 * **Kalem yerine ⋮ (G10k, contract §7m — G10c'nin oda silme kararlarını
 * ezer).** Sahibi fark etti: üst barın sağında ileride "Siparişi Tamamla"
 * olacak, oda silme oraya ait değil; uzun basma keşfedilemez. ⋮'ye dokunmak
 * odayı SEÇMEZ, yalnız uygulama içi bir menü açar (`RoomMenu`) — iki
 * seçenek: "Adı Değiştir" (odayı seçer, satırı doğrudan düzenleme moduna
 * alır — metin seçili GELMEZ, G1b'nin ayrımı) ve "Odayı Sil" (tehlike
 * tonu, G10c'nin iki adımlı onayı aynen). Oda silme artık üst barda DEĞİL
 * (§7m: "Üst bardan 'Odayı Sil' kalkar").
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b).
 */
export function RoomRow({ room, selected, onSelect, focusRoomId, onFocusHandled, onRequestCloseOverlays }: RoomRowProps) {
  const renameRoom = useMeasurementStore((state) => state.renameRoom);
  const removeRoom = useMeasurementStore((state) => state.removeRoom);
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

  const moreButtonRef = useRef<View>(null);
  const [menuAnchor, setMenuAnchor] = useState<Rect | null>(null);

  // "Oda Ekle" sonrası otomatik odaklanma — yalnız bu satır hedefse.
  // `addRoom()` yeni odayı zaten seçili yapıyor, burada ayrıca `onSelect`
  // çağrılmıyor.
  useEffect(() => {
    if (focusRoomId === room.id) {
      startWithSelectAll();
      onFocusHandled();
    }
  }, [focusRoomId, room.id]);

  function handleMorePress() {
    // Menü açılmadan ÖNCE açık katmanlar kapanır (contract §7m: "iki geçici
    // katman üst üste binmez"). `Keyboard.dismiss()` başka bir satırda açık
    // olabilecek ad düzenlemesini blur eder — blur zaten `finish()`i
    // (commit) tetikliyor (bkz. `useInlineTextEdit`/`useBlurOnKeyboardHide`
    // deseni), burada ayrıca çağırmaya gerek yok. `onRequestCloseOverlays`
    // ise `MeasurementScreen` üzerinden ayrı bir component ağacındaki
    // (`CanvasContent`) açık tuş takımını kapatır. Bu satırın KENDİSİ
    // düzenleme modundaysa ⋮ zaten render edilmiyor (`!editing` altında),
    // o yüzden intra-row çakışma yok.
    Keyboard.dismiss();
    onRequestCloseOverlays();
    moreButtonRef.current?.measureInWindow((x, y, width, height) => {
      setMenuAnchor({ x, y, width, height });
    });
  }

  function handleRenameFromMenu() {
    setMenuAnchor(null);
    onSelect(room.id);
    // Elle dokunarak girilen düzenleme: metin seçili GELMEZ (contract §7m,
    // G1b'nin ayrımı) — `start()`, `startWithSelectAll()` değil.
    start();
  }

  function handleDeleteFromMenu() {
    setMenuAnchor(null);
    // İki adımlı onay G10c'den AYNEN (contract §7m: "mevcut iki adımlı onay
    // aynen") — eskiden `TopBar`daydı, üst bar bu düğmeyi kaybettiği için
    // (G10k) buraya taşındı. Onay mantığı tek yerde: `TopBar`daki kopyası
    // kaldırıldı, ikinci bir yerde tekrarlanmıyor.
    Alert.alert(
      'Oda silinsin mi?',
      `"${room.name}" odası ve içindeki tüm pencereler, ölçüler kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Odayı Sil', style: 'destructive', onPress: () => removeRoom(room.id) },
      ]
    );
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
          ref={moreButtonRef}
          onPress={handleMorePress}
          accessibilityLabel="Oda seçenekleri"
          className="items-center justify-center rounded-full"
          style={{ minWidth: TOUCH.rowMin, minHeight: TOUCH.rowMin }}
        >
          {/* `size` ikonun görsel glif boyutu — dokunma hedefi yukarıdaki
              Pressable'ın minWidth/minHeight'i ile ayrı garanti ediliyor
              (contract §4b: ikon boyutu ile dokunma hedefi karıştırılmaz). */}
          <MaterialIcons name="more-vert" size={18} className="text-text-muted" />
        </Pressable>
      )}

      {menuAnchor && (
        <RoomMenu
          anchorRect={menuAnchor}
          onRename={handleRenameFromMenu}
          onDelete={handleDeleteFromMenu}
          onClose={() => setMenuAnchor(null)}
        />
      )}
    </View>
  );
}
