import { useEffect } from 'react';
import { Keyboard, type TextInput } from 'react-native';

/**
 * Satır içi ad alanlarını klavye kapanınca blur eder (G10a, contract §7m).
 *
 * Bulgu: "Oda Ekle" sonrası donanım geri tuşuyla klavye kapatılınca başlık
 * seçili (vurgulu) görünmeye devam ediyordu — Android'de geri tuşu klavyeyi
 * kapatır ama `TextInput`'u native olarak blur ETMEZ. `keyboardDidHide`
 * olayında elle `blur()` çağrılır; çağıranın kendi `onBlur`u zaten
 * düzenlemeyi commit ediyor (bkz. `useInlineTextEdit`), bu yüzden burada
 * ayrıca commit çağrılmaz — blur'un kendisi yeterli.
 *
 * `active` düzenleme modunda değilken (`editing === false`) dinleyici
 * kurulmaz — kapalı bir alanın klavye olayına tepki vermesi gereksiz.
 *
 * G10a'da doğrudan `RoomTitle`de kullanıldı (o dosya G10d'de kalktı);
 * bugün `useInlineTextEdit` üzerinden `RoomRow`un ad düzenleme alanında
 * kullanılıyor — davranış aynı, yalnız çağıran taraf değişti.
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
