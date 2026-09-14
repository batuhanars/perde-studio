import { useEffect } from 'react';
import { Keyboard, type TextInput } from 'react-native';

/**
 * Satır içi ad alanlarını klavye kapanınca blur eder (G10a, contract §7m).
 *
 * Bulgu: "Oda Ekle" sonrası donanım geri tuşuyla klavye kapatılınca başlık
 * seçili (vurgulu) görünmeye devam ediyordu — Android'de geri tuşu klavyeyi
 * kapatır ama `TextInput`'u native olarak blur ETMEZ. `keyboardDidHide`
 * olayında elle `blur()` çağrılır; `onBlur` zaten düzenlemeyi commit ediyor
 * (bkz. `RoomTitle`), bu yüzden burada ayrıca commit çağrılmaz — blur'un
 * kendisi yeterli.
 *
 * `active` düzenleme modunda değilken (`editing === false`) dinleyici
 * kurulmaz — kapalı bir alanın klavye olayına tepki vermesi gereksiz.
 *
 * Üç kullanım yeri (contract §7m: "bu kural G10d'deki yeni alanlara da
 * uygulanır"): `RoomTitle` (G10a), oda satırının ad düzenleme alanı ve
 * üst bardaki dosya adı alanı (ikisi de G10d). Tek hook'ta durduğu için
 * davranış üçünde de birebir aynı.
 */
export function useBlurOnKeyboardHide(inputRef: React.RefObject<TextInput | null>, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      inputRef.current?.blur();
    });
    return () => subscription.remove();
  }, [active, inputRef]);
}
