import type { Position, Rect, Size } from './keypadPosition';

/**
 * Oda satırındaki ⋮ menüsünün ekran konumunu hesaplar (G10k, contract §7m).
 *
 * `computeKeypadPosition`in (§7f) aynı "önce tercih, sığmazsa diğer tarafa
 * geç" deseni — fark **hizalama**: tuş takımı düzenlenen alanın SOL kenarına
 * hizalanır ve alanla arasında boşluk bırakır (kutu alanı örtmesin diye);
 * ⋮ menüsü ise contract'ın kendi sözüyle "satırın sağ kenarına hizalı" —
 * düğmenin SAĞ kenarına hizalanır, boşluk yok (menü doğrudan düğmenin
 * dibinde açılır, "⋮'nin altında").
 *
 * Saf fonksiyon — RN'den habersiz, `measureInWindow`in ürettiği düz
 * sayılarla çalışır. Testle doğrulanır, cihazda tek tek denenmez.
 */
export function computeRoomMenuPosition(
  anchorRect: Rect,
  screenSize: Size,
  menuSize: Size,
  margin: number
): Position {
  const belowTop = anchorRect.y + anchorRect.height;
  const fitsBelow = belowTop + menuSize.height <= screenSize.height - margin;

  const aboveTop = anchorRect.y - menuSize.height;
  const fitsAbove = aboveTop >= margin;

  let y: number;
  if (fitsBelow) {
    y = belowTop;
  } else if (fitsAbove) {
    y = aboveTop;
  } else {
    // Ne alta ne üste sığıyor (çok kısa ekran) — ekran dışına taşmasın diye
    // üst kenara sabitlenir (bkz. `computeKeypadPosition`, aynı kural).
    y = margin;
  }

  const rightEdge = anchorRect.x + anchorRect.width;
  const minX = margin;
  const maxX = screenSize.width - margin - menuSize.width;
  const x = Math.min(Math.max(rightEdge - menuSize.width, minX), maxX);

  return { x, y };
}
