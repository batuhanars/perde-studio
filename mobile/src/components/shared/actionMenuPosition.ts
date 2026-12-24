import type { Position, Rect, Size } from './keypadPosition';

/**
 * `ActionMenu`nün (⋮ ile açılan uygulama içi menü) ekran konumunu hesaplar
 * (G10k, contract §7m). Oda satırı, müşteri bilgi kartı — hangi ekrandan
 * açıldığından bağımsız, tek konum matematiği (Tur 2b promosyonu, contract
 * §10h).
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
export function computeActionMenuPosition(
  anchorRect: Rect,
  screenSize: Size,
  menuSize: Size,
  margin: number,
  /** `right`: ⋮ düğmeleri. `left`: seçici düğmeler (liste düğmenin sol kenarından başlar). */
  align: 'left' | 'right' = 'right'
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
  // Sola hizalı liste sağdan taşacaksa düğmenin sağ kenarına hizalanır.
  const alignLeft = align === 'left' && anchorRect.x <= maxX;
  const x = Math.min(Math.max(alignLeft ? anchorRect.x : rightEdge - menuSize.width, minX), maxX);

  return { x, y };
}
