import { useEffect, useRef, useState } from 'react';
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

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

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

  return { editing, draft, setDraft, selectAllOnFocus, inputRef, start, startWithSelectAll, finish };
}
