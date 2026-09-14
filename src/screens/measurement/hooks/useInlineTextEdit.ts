import { useRef, useState } from 'react';
import type { TextInput } from 'react-native';

import { useBlurOnKeyboardHide } from './useBlurOnKeyboardHide';

interface UseInlineTextEditOptions {
  /** O anki saklı değer — düzenleme BAŞLARKEN taslağın ilk hali olur. */
  value: string;
  /** Düzenleme bitince (blur/submit/klavye kapanma) taslakla çağrılır. */
  onCommit: (value: string) => void;
}

/**
 * Yerinde metin düzenleme — dokununca düzenlemeye gir, blur/submit'te
 * commit et (G10d, contract §7m). `RoomTitle`in G1b'de kurduğu deseni
 * (düzenleme durumu, taslak, "Oda Ekle" sonrası tümü-seçili odaklanma,
 * klavye kapanınca blur) tek yerde topluyor — `RoomTitle.tsx` kalktı,
 * oda adı artık `RoomRow`un kendi içinde düzenleniyor (oda başlık şeridi
 * kalktı, §7b'yi ezen G10d kararı) ve bu hook onun yerini alıyor.
 *
 * Şu an tek kullanım yeri `RoomRow`; genel amaçlı yazıldı çünkü aynı
 * durum makinesi (`editing` / `draft` / `selectAllOnFocus` / klavye
 * kapanınca blur) ileride başka bir yerinde-düzenlenen alanda (örn.
 * sipariş akışı ekranları, contract §7n) tekrar gerekebilir — ayrı
 * dosyada durması, RoomRow şişmesin diye.
 *
 * `start()` elle dokunarak girilen düzenleme için — imleç normal davranır,
 * metin seçili gelmez (niyet genelde mevcut adı düzeltmek). `startWithSelectAll()`
 * "Oda Ekle" sonrası otomatik odaklanma için — G1b'nin cihaz bulgusu: metin
 * seçili gelmezse ilk tuş vuruşu eski ada eklenir ("Oda 1Salon").
 */
export function useInlineTextEdit({ value, onCommit }: UseInlineTextEditOptions) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [selectAllOnFocus, setSelectAllOnFocus] = useState(false);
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

  function start() {
    setDraft(value);
    setSelectAllOnFocus(false);
    setEditing(true);
  }

  function startWithSelectAll() {
    setDraft(value);
    setSelectAllOnFocus(true);
    setEditing(true);
  }

  function finish() {
    onCommit(draft);
    setEditing(false);
  }

  return {
    editing,
    draft,
    setDraft,
    selectAllOnFocus,
    inputRef,
    start,
    startWithSelectAll,
    finish,
    handleInputLayout,
  };
}
