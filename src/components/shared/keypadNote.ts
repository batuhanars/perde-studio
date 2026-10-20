/**
 * Keypad not satırı (Teslim Revize A1-d). `hint` ya da `max` verilen keypad'de
 * ipucu / uyarı satırı kutu AÇILIRKEN yer tutar (boşken görünmez): içerik
 * değişince kutunun boyu ve tuşların konumu kaymaz. Verilmeyenlerde yer
 * ayrılmaz (ölçü, kapora, fiyat bugünkü boyunda).
 */

/** Not satırının yüksekliği (dp); `text-[13px]`. */
export const KEYPAD_NOTE_LINE_HEIGHT = 18;

/**
 * Ayrılan not alanı İKİ satır (A1-e): gösterge cümlesi ("Yeni bir değer yazın —
 * hiçbir şey yazmadan Tamam'a basarsanız mevcut değer korunur.") tek satıra
 * sığmıyor; "…" yalnız iki satırı da aşan metinde. Yükseklik içerikten bağımsız.
 */
export const KEYPAD_NOTE_LINES = 2;
export const KEYPAD_NOTE_HEIGHT = KEYPAD_NOTE_LINE_HEIGHT * KEYPAD_NOTE_LINES;

/**
 * Değer satırının sabit yüksekliği (dp): boş referans 28 punto, yazılmış değer
 * 44 / 34 punto çiziliyordu; ilk tuşta satır uzayıp tuşları kaydırıyordu.
 * Yer ayıran keypad'de satır bu yüksekliğe ve satır aralığına sabitlenir.
 */
export const KEYPAD_VALUE_ROW_HEIGHT = 56;

export function reservesKeypadNote(props: { hint?: unknown; max?: number }): boolean {
  return props.hint !== undefined || props.max !== undefined;
}

/**
 * Satırda gösterilecek metin; öncelik: sınır uyarısı > canlı ipucu > gösterge
 * ipucu. Boş metin satırı görünmez bırakır ama yer tutar.
 */
export function keypadNoteText(parts: { overMaxText: string | null; hintText: string | null; displayHint: string }): string {
  if (parts.overMaxText !== null) return parts.overMaxText;
  if (parts.hintText !== null) return parts.hintText;
  return parts.displayHint;
}
