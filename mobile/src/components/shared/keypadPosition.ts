export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Position {
  x: number;
  y: number;
}

/**
 * Kutu ile düzenlenen alan arasındaki boşluk (dp) — kutu alanı örtmesin diye.
 * Dışa aktarılıyor (Sipariş Akışı Tur 2d-d, contract §10l/5): Hızlı Ölçü'nün
 * seri giriş konumu (`seriesKeypadPosition.ts`) bu sabitin AYNISINI kullanarak
 * "sahte" bir alan dikdörtgeni üretiyor — ikinci bir `8` kopyası yazılmaz.
 */
export const FIELD_GAP = 8;

/**
 * Tuş takımı kutusunun ekran konumunu hesaplar (F0-7, contract §7f).
 *
 * Tasarımın sabit `br`/`tl`/`left` konumları KULLANILMAZ — isterler §7.6
 * bunları "mockup'ta gerçek olmayan" diye işaretliyor. Konum, düzenlenen
 * alanın `measureInWindow` ile ölçülen gerçek ekran dikdörtgeninden
 * hesaplanır.
 *
 * Kural:
 * - Kutu, alanın dikdörtgenini **örtmez** — usta ne yazdığını görmeli.
 * - Dikey tercih sırası: alanın **altı** → **üstü**. İkisi de sığmıyorsa
 *   (çok kısa ekran) kutu ekranın üst kenarına `margin` ile sabitlenir —
 *   sığdırmak imkansızsa en azından ekran dışına taşmaz.
 * - Yatayda alana hizalanır (sol kenarlar çakışır), ekran kenarlarına
 *   `margin` kadar payla kırpılır.
 *
 * Saf fonksiyon — RN'den habersiz, `measureInWindow`in ürettiği düz
 * sayılarla çalışır. Testle doğrulanır, cihazda tek tek denenmez.
 */
export function computeKeypadPosition(
  fieldRect: Rect,
  screenSize: Size,
  boxSize: Size,
  margin: number
): Position {
  const belowTop = fieldRect.y + fieldRect.height + FIELD_GAP;
  const fitsBelow = belowTop + boxSize.height <= screenSize.height - margin;

  const aboveTop = fieldRect.y - FIELD_GAP - boxSize.height;
  const fitsAbove = aboveTop >= margin;

  let y: number;
  if (fitsBelow) {
    y = belowTop;
  } else if (fitsAbove) {
    y = aboveTop;
  } else {
    // Ne alta ne üste sığıyor (kutu ekrana göre çok uzun) — ekran dışına
    // taşmasın diye üst kenara sabitlenir. Alanı örtebilir; bu durum gerçek
    // cihaz ölçülerinde beklenmiyor (bkz. contract §3 LAYOUT.keypadBox).
    y = margin;
  }

  const minX = margin;
  const maxX = screenSize.width - margin - boxSize.width;
  const x = Math.min(Math.max(fieldRect.x, minX), maxX);

  return { x, y };
}
