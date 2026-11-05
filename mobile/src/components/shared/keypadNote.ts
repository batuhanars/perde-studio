/**
 * Keypad başlık alanı (Teslim Revize A1-d, E1). Değer satırı ve not alanı HER keypad'de
 * kutu AÇILIRKEN sabit yer tutar (boşken görünmez): içerik değişince (boş referans +
 * açıklama -> yazılan değer, canlı ipucu, uyarı) kutunun boyu ve tuşların konumu
 * kaymaz. E1'den önce yalnız `hint`/`max` verilenler yer ayırıyordu; ölçü, kapora ve
 * fiyat keypad'i ilk tuşta ~9 px aşağı kayıyordu.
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

/**
 * Satırda gösterilecek metin; öncelik: sınır uyarısı > canlı ipucu > gösterge
 * ipucu. Boş metin satırı görünmez bırakır ama yer tutar.
 */
export function keypadNoteText(parts: { overMaxText: string | null; hintText: string | null; displayHint: string }): string {
  if (parts.overMaxText !== null) return parts.overMaxText;
  if (parts.hintText !== null) return parts.hintText;
  return parts.displayHint;
}

/**
 * Sınır denetimi (Teslim Revize A `max`, AG `min`): `max` DAHİL geçerli (değer sınırı aşarsa 'max'), `min` HARİÇ
 * (değer `min`e eşit ya da altındaysa 'min'; iskonto böleni 1'den büyük olmalı). Boş değer (`null`) sınırdan geçer.
 */
export function keypadLimitViolation(value: number | null, limits: { min?: number; max?: number }): 'min' | 'max' | null {
  if (value === null) return null;
  if (limits.max !== undefined && value > limits.max) return 'max';
  if (limits.min !== undefined && value <= limits.min) return 'min';
  return null;
}
