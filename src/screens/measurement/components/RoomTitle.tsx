import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { useBlurOnKeyboardHide } from '../hooks/useBlurOnKeyboardHide';

interface RoomTitleProps {
  /**
   * Odaklanması istenen odanın id'si — "Oda Ekle" sonrası `MeasurementScreen`'den
   * gelir (contract §7b: ekleme sonrası isim alanı otomatik odaklanır).
   * `null` iken hiçbir odaklanma isteği yok.
   */
  focusRoomId: string | null;
  /** Odaklanma isteği uygulandıktan sonra `MeasurementScreen`'e "tükendi" sinyali. */
  onFocused: () => void;
}

/**
 * Seçili odanın adı — orta tuval alanının üstünde, dokununca düzenlenebilir
 * (contract §7b). İsimlendirme bu kurguda taşıyıcı: imalat föyünde
 * `Oda 3 . Fon` satırı adsız kalırsa imalatçıya hiçbir şey söylemez, bu
 * yüzden gömülü bir menüye saklanmaz.
 *
 * Seçili oda yoksa hiçbir şey render etmez.
 *
 * Şeridin kendi çerçevesi (kenar, zemin, en az yükseklik) `MeasurementScreen`de:
 * G7'de aynı şeridi "N ölçü eksik" özeti de paylaşıyor (F0-11) ve çerçeveyi
 * iki component'in ayrı ayrı çizmesi ikisinin hizasını birbirine bağlardı.
 */
export function RoomTitle({ focusRoomId, onFocused }: RoomTitleProps) {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const renameRoom = useMeasurementStore((state) => state.renameRoom);

  // Düzenleme sırasındaki metin yalnız geçici UI durumu (contract §1) —
  // domain'e her tuş vuruşunda yazılmaz, yalnız düzenleme bitince commit edilir.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  // İki farklı giriş yolu, iki farklı imleç davranışı gerektiriyor (cihaz
  // denetimi bulgusu): "Oda Ekle" sonrası otomatik odaklanmada metin baştan
  // sona SEÇİLİ gelmeli — aksi halde ilk tuş vuruşu "Oda 1" metnine EKLENİYOR
  // ("Oda 1Salon"), usta önce 6 karakteri silmek zorunda kalıyor ve otomatik
  // odaklanmanın kazandırdığı hız geri gidiyor. Ustanın kendi dokunup
  // düzenlemeye girdiği yolda (`startEditing`) niyet genelde mevcut adı
  // düzeltmek, komple değiştirmek değil — orada seçili gelmemeli, imleç
  // normal davranmalı. Bu yüzden tek bir `editing` bayrağı yetmiyor; hangi
  // yoldan girildiğini ayrıca taşıyoruz.
  const [selectAllOnFocus, setSelectAllOnFocus] = useState(false);
  const inputRef = useRef<TextInput>(null);
  // Donanım geri tuşuyla klavye kapanınca alan blur olur ve düzenleme commit
  // edilir (G10a, contract §7m) — `onBlur` zaten `finishEditing`i çağırıyor.
  useBlurOnKeyboardHide(inputRef, editing);

  // Seçili oda değiştiğinde (başka bir odaya geçildiğinde) düzenleme modu kapanır.
  useEffect(() => {
    setEditing(false);
  }, [selectedRoom?.id]);

  // "Oda Ekle" sonrası otomatik odaklanma — yalnız gösterilen oda hedefse.
  useEffect(() => {
    if (selectedRoom && focusRoomId === selectedRoom.id) {
      setDraft(selectedRoom.name);
      setSelectAllOnFocus(true);
      setEditing(true);
      onFocused();
    }
  }, [focusRoomId, selectedRoom, onFocused]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (!selectedRoom) return null;

  function startEditing() {
    setDraft(selectedRoom!.name);
    setSelectAllOnFocus(false);
    setEditing(true);
  }

  function finishEditing() {
    renameRoom(selectedRoom!.id, draft);
    setEditing(false);
  }

  return (
    <View className="justify-center">
      {editing ? (
        <TextInput
          ref={inputRef}
          value={draft}
          onChangeText={setDraft}
          onBlur={finishEditing}
          onSubmitEditing={finishEditing}
          returnKeyType="done"
          selectTextOnFocus={selectAllOnFocus}
          className="font-sans-semibold text-lg text-text"
        />
      ) : (
        <Pressable onPress={startEditing}>
          <AppText variant="title" className="text-lg">
            {selectedRoom.name}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
