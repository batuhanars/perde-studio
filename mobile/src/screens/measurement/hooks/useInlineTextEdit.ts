import { useRef } from 'react';
import type { TextInput } from 'react-native';

import { useBlurOnKeyboardHide } from './useBlurOnKeyboardHide';

interface UseInlineTextEditOptions {
  /**
   * Bu satırda düzenleme açık mı. Artık `measurementStore`daki
   * `editingRoomId`den türüyor (G10l-2, contract §7m) — durumun KENDİSİ
   * (editing/draft) bu hook'ta değil store'da, çünkü kapanış
   * tetikleyicilerinden en az biri (`selectRoom`, başka bir satıra dokunma)
   * düzenlenen satırdan TAMAMEN AYRI bir component örneğinde gerçekleşiyor;
   * eski tasarımda (bu hook'un kendi `useState`i) satırın DIŞINDAN
   * "düzenlemeyi kapat" çağrısı yapılamıyordu — cihazda doğrulanan kusurun
   * (Oda 2 düzenlenirken Oda 5'e dokununca yazının Oda 2'ye gitmesi) kök
   * nedeni buydu.
   */
  editing: boolean;
}

/**
 * Satır içi metin düzenlemesinin ODAK mekaniği — durumu DEĞİL (G10d, G10i-2,
 * G10l-1, contract §7m). `RoomRow`un iki giriş noktası ("Oda Ekle" sonrası
 * otomatik odaklanma · ⋮ → "Adı Değiştir") `measurementStore`nin
 * `beginEditingRoomName`iyle `editingRoomId`i açar; bu hook yalnız "TextInput
 * mount olunca native klavyeyi güvenilir biçimde nasıl açtırırım" sorusuna
 * cevap veriyor. **Tek fonksiyon** (`handleInputLayout`) — iki giriş noktası
 * da bunu kullanır, ikinci bir "klavyeyi aç" kopyası yazılmadı (contract
 * §7m, G10l-1).
 *
 * Şu an tek kullanım yeri `RoomRow`; `editing` dışarıdan geldiği için genel
 * amaçlı kaldı — ileride başka bir yerinde-düzenlenen alanda (sipariş akışı
 * ekranları, contract §7n) o alanın kendi durumunu (kendi store'u ya da
 * local state) buraya `editing` olarak geçirip tekrar kullanılabilir.
 */
export function useInlineTextEdit({ editing }: UseInlineTextEditOptions) {
  const inputRef = useRef<TextInput>(null);

  useBlurOnKeyboardHide(inputRef, editing);

  /**
   * Odaklanma `TextInput`in KENDİ `onLayout`ına bağlı, `editing` true olur
   * olmaz bir `useEffect`te DEĞİL (G10i-2, contract §7m).
   *
   * Kök neden cihazda `adb logcat` ile doğrulandı — Android tarafı tam
   * gerekçeyi veriyor:
   *
   * ```
   * ImeTracker: onRequestShow ... reason SHOW_SOFT_INPUT
   * ImeTracker: onFailed at PHASE_CLIENT_VIEW_SERVED
   * InputMethodManager: Ignoring showSoftInput() as
   *   view=ReactEditText{... 0,0-0,0 #b0} is not served.
   * ```
   *
   * `.focus()` çağrıldığı anda `EditText`in native ölçüsü hâlâ `0,0-0,0` —
   * Fabric'in `onLayout` JS olayı, native tarafın `View.layout()`unu
   * gerçekten uygulamasından ÖNCE ateşlenebiliyor. Bu yüzden `onLayout`
   * içinde bile `.focus()`u DOĞRUDAN çağırmak yetmedi (denendi, aynı log);
   * çağrı bir sonraki native çizim çerçevesine (`requestAnimationFrame`)
   * ertelenince `EditText` gerçek boyutuna kavuşmuş oluyor ve
   * `showSoftInput` `PHASE_CLIENT_VIEW_SERVED`'i geçiyor.
   *
   * Zaten mount olmuş bir listeye satır eklerken (sol paneldeki "Oda Ekle")
   * `useEffect`teki eski `.focus()` de çalışıyordu çünkü o commit'te ekstra
   * ağır native iş (Skia tuvali dahil koca üç parçalı düzenin BAŞTAN
   * mount'u) yoktu — `onLayout` + `requestAnimationFrame` ikisi için de
   * doğru, tek yol her iki akışta da aynı garantiyi veriyor.
   */
  function handleInputLayout() {
    if (!editing) return;
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }

  return { inputRef, handleInputLayout };
}
