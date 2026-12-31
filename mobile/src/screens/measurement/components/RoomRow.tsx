import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppAlert } from '../../../store/alertStore';
import { ActionMenu } from '../../../components/shared/ActionMenu';
import type { Rect } from '../../../components/shared/keypadPosition';
import { useCommitOnLeave } from '../../../components/shared/useCommitOnLeave';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Room } from '@shared/domain/types';
import { windowCountLabel } from '@shared/domain/window';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { useInlineTextEdit } from '../hooks/useInlineTextEdit';
import { useReadOnly } from '../readOnlyContext';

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
   * `commitEditingRoomName` (G10l-2/G10m-2, hem commit hem klavye kapatma
   * tek çıkış noktası) ile kapatılıyor (bkz. `handleMorePress`).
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
 * bağlıyor. `RoomTitle.tsx` bu yüzden kalktı.
 *
 * **Düzenleme DURUMU `measurementStore`da, ODAK mekaniği `useInlineTextEdit`de**
 * (G10l-2, contract §7m — ayrım bilinçli). Durum store'da çünkü kapanış
 * tetikleyicilerinden biri (`selectRoom`, başka bir satıra dokunma) bu
 * satırdan TAMAMEN AYRI bir component örneğinde tetikleniyor; local
 * `useState` bu satırın DIŞINDAN kapatılamazdı (cihazda doğrulanan kusurun
 * kök nedeni).
 *
 * **Kalem yerine ⋮ (G10k, contract §7m — G10c'nin oda silme kararlarını
 * ezer).** Sahibi fark etti: üst barın sağında ileride "Siparişi Tamamla"
 * olacak, oda silme oraya ait değil; uzun basma keşfedilemez. ⋮'ye dokunmak
 * odayı SEÇMEZ, yalnız uygulama içi bir menü açar (`ActionMenu`,
 * `src/components/shared/`, Tur 2b promosyonu — eskiden bu ekrana özgü
 * `RoomMenu`) — iki seçenek: "Adı Değiştir" (odayı seçer, satırı doğrudan
 * düzenleme moduna alır — metin seçili GELMEZ, G1b'nin ayrımı) ve "Odayı Sil"
 * (tehlike tonu, G10c'nin iki adımlı onayı aynen). Oda silme artık üst barda
 * DEĞİL (§7m: "Üst bardan 'Odayı Sil' kalkar").
 *
 * İkon `@expo/vector-icons`'ın `MaterialIcons` ailesinden (contract §4b).
 */
export function RoomRow({ room, selected, onSelect, focusRoomId, onFocusHandled, onRequestCloseOverlays }: RoomRowProps) {
  const readOnly = useReadOnly();
  const removeRoom = useMeasurementStore((state) => state.removeRoom);
  const editingRoomId = useMeasurementStore((state) => state.editingRoomId);
  const editingRoomDraft = useMeasurementStore((state) => state.editingRoomDraft);
  const editingRoomSelectAll = useMeasurementStore((state) => state.editingRoomSelectAll);
  const beginEditingRoomName = useMeasurementStore((state) => state.beginEditingRoomName);
  const setEditingRoomDraft = useMeasurementStore((state) => state.setEditingRoomDraft);
  const commitEditingRoomName = useMeasurementStore((state) => state.commitEditingRoomName);

  // Düzenleme durumu artık `measurementStore`da (G10l-2, contract §7m) —
  // yalnız bu satır mı düzenleniyor, store'un tek `editingRoomId`sinden
  // türüyor. Odak mekaniği (`useInlineTextEdit`) ayrı bir kaygı, bkz. o dosya.
  const editing = editingRoomId === room.id;
  const { inputRef, handleInputLayout } = useInlineTextEdit({ editing });

  // Üst bardaki Geri ekranı blur getirmeden söker; yalnız bu satırın açık düzenlemesi kaydedilir.
  useCommitOnLeave(() => {
    if (useMeasurementStore.getState().editingRoomId === room.id) commitEditingRoomName();
  });

  const moreButtonRef = useRef<View>(null);
  const [menuAnchor, setMenuAnchor] = useState<Rect | null>(null);

  // "Oda Ekle" sonrası otomatik odaklanma — yalnız bu satır hedefse.
  // `addRoom()` yeni odayı zaten seçili yapıyor, burada ayrıca `onSelect`
  // çağrılmıyor.
  useEffect(() => {
    if (focusRoomId === room.id) {
      beginEditingRoomName(room.id, true);
      onFocusHandled();
    }
  }, [focusRoomId, room.id]);

  function handleMorePress() {
    // Menü açılmadan ÖNCE açık katmanlar kapanır (contract §7m: "iki geçici
    // katman üst üste binmez"). `commitEditingRoomName` — tek çıkış noktası
    // (G10l-2) — başka bir satırda açık olabilecek ad düzenlemesini oradan
    // KAPATIR (hangi satırın açık olduğunu bilmemize gerek yok, store
    // biliyor) VE gerçekten commit ederse yumuşak klavyeyi de indirir
    // (G10m-2) — burada AYRICA `Keyboard.dismiss()` YAZILMAZ, tek çıkış
    // noktasının kopyası olurdu. `onRequestCloseOverlays` ise
    // `MeasurementScreen` üzerinden ayrı bir component ağacındaki
    // (`CanvasContent`) açık tuş takımını kapatır. Bu satırın KENDİSİ
    // düzenleme modundaysa ⋮ zaten render edilmiyor (`!editing` altında), o
    // yüzden intra-row çakışma yok.
    commitEditingRoomName();
    onRequestCloseOverlays();
    moreButtonRef.current?.measureInWindow((x, y, width, height) => {
      setMenuAnchor({ x, y, width, height });
    });
  }

  function handleRenameFromMenu() {
    // Menü `Modal`ı (`ActionMenu`) ayrı bir native Dialog penceresidir; bu
    // satırı AYNI ANDA düzenleme moduna almak, TextInput'un mount olup
    // `onLayout`→RAF→`focus()` zincirini (G10i-2, `useInlineTextEdit`)
    // Android'in pencere odağını Dialog'dan bu ekrana henüz DEVRETMEDİĞİ
    // an çalıştırıyordu (G10l-1, contract §7m). Sonuç: alan native View
    // düzeyinde odak KAZANIYOR (adb ile gönderilen karakter oraya düşüyor,
    // cihazda doğrulandı) ama `showSoftInput` isteği pencere henüz odağı
    // devralmadığı için Android tarafında sessizce başarısız oluyor — bu,
    // "dialog kapanır kapanmaz klavye açtırma" için bilinen bir Android
    // davranışı (`InputMethodManager.showSoftInput`, hedef view'ın PENCERESİ
    // odaklı değilse çalışmaz). "Oda Ekle" yolunda hiç modal yok, bu yarış
    // hiç oluşmuyor.
    //
    // Düzeltme: menünün kapanmasına (native Dialog'un pencere odağını geri
    // bırakmasına) bir çerçeve payı bırakmak — G10i-2'nin AYNI mekanizmasını
    // (`beginEditingRoomName` → render → `onLayout` → `handleInputLayout`)
    // yalnız bir adım GECİKMELİ tetiklemek. İkinci bir "klavyeyi aç" kopyası
    // YAZILMADI; tek fonksiyon iki giriş noktasından da (burada ve
    // `focusRoomId` efektinde) aynen çağrılıyor.
    setMenuAnchor(null);
    requestAnimationFrame(() => {
      // `onSelect` (`selectRoom`) zaten `commitEditingRoomName`i kendi
      // içinde çağırıyor (G10l-2) — burada ayrıca çağırmaya gerek yok.
      // Sıralama önemli: önce SEÇ (varsa başka düzenleme kapanır), sonra BU
      // odayı düzenlemeye al.
      onSelect(room.id);
      // Elle dokunarak girilen düzenleme: metin seçili GELMEZ (contract
      // §7m, G1b'nin ayrımı) — `selectAll: false`, `focusRoomId`
      // yolundaki `true`'nun tersi.
      beginEditingRoomName(room.id, false);
    });
  }

  function handleDeleteFromMenu() {
    setMenuAnchor(null);
    // İki adımlı onay G10c'den AYNEN (contract §7m: "mevcut iki adımlı onay
    // aynen") — eskiden `TopBar`daydı, üst bar bu düğmeyi kaybettiği için
    // (G10k) buraya taşındı. Onay mantığı tek yerde: `TopBar`daki kopyası
    // kaldırıldı, ikinci bir yerde tekrarlanmıyor.
    AppAlert.alert(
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
          ? 'flex-row items-center justify-between rounded-[10px] border border-transparent bg-primary px-3 py-1.5'
          : 'flex-row items-center justify-between rounded-[10px] border border-line-faint bg-surface px-3 py-1.5'
      }
      style={{ minHeight: TOUCH.rowMax }}
    >
      {/* Tasarım: ad + alt satır (U1, K2) — ikisi aynı sütunda, aralarında 1. */}
      <View className="min-w-0 flex-1 self-stretch justify-center" style={{ gap: 1 }}>
        {editing ? (
          <TextInput allowFontScaling={false}
            ref={inputRef}
            value={editingRoomDraft}
            autoCapitalize="words"
            onChangeText={setEditingRoomDraft}
            onBlur={commitEditingRoomName}
            onSubmitEditing={commitEditingRoomName}
            onLayout={handleInputLayout}
            returnKeyType="done"
            selectTextOnFocus={editingRoomSelectAll}
            // Düzenleme seçili (teal) kartta açılır: metin, imleç ve seçim açık.
            cursorColor="#FFFFFF"
            selectionColor="rgba(255,255,255,0.45)"
            className="p-0 font-sans-bold text-base text-white"
          />
        ) : (
          <Pressable onPress={() => onSelect(room.id)} className="justify-center" hitSlop={4}>
            <AppText
              variant="body"
              numberOfLines={1}
              className={selected ? 'font-sans-bold text-white' : 'font-sans-semibold text-text'}
            >
              {room.name}
            </AppText>
          </Pressable>
        )}
        <AppText
          variant="body"
          // Seçiliyken rgba(255,255,255,.78): `text-[rgba(...)]` sınıfı `text-text`i
          // ezmedi (cihazda ölçüldü, metin koyu kaldı) — satır içi stil kesin kazanır.
          className={selected ? 'font-sans-medium text-[12.5px]' : 'font-sans-medium text-[12.5px] text-text-label'}
          style={selected ? { color: 'rgba(255,255,255,0.78)' } : undefined}
        >
          {windowCountLabel(room.windows.length)}
        </AppText>
      </View>

      {!editing && !readOnly && (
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
          <MaterialIcons
            name="more-vert"
            size={18}
            className={selected ? 'text-[#8FD0C9]' : 'text-dashed-line'}
          />
        </Pressable>
      )}

      {menuAnchor && (
        <ActionMenu
          anchorRect={menuAnchor}
          rows={[
            { label: 'Adı Değiştir', icon: 'edit', onPress: handleRenameFromMenu },
            { label: 'Odayı Sil', icon: 'delete', onPress: handleDeleteFromMenu, danger: true },
          ]}
          onClose={() => setMenuAnchor(null)}
        />
      )}
    </View>
  );
}
