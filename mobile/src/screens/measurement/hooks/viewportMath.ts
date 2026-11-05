import type { GestureResponderEvent } from 'react-native';

/**
 * `useCanvasViewport`in saf yardımcıları — ayrı dosyada, hook zaten 300
 * satırı aşıyordu (kod disiplini: "dosya 300+ satır → böl").
 */

/** Verilen ölçeği `[min, max]` aralığına kırpar. */
export function clampScale(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * "SIĞDIR" dönüşümü (Revize AF/4): içerik sınır kutusunun (dünya koordinatı, negatif köken olabilir) tamamı görünecek
 * ölçek (`Math.min(1, ...)`, büyütmez, `[min, max]`a kırpılır) ve kutuyu görüntü alanına ortalayan öteleme.
 */
export function fitTransform(
  bounds: { left: number; top: number; width: number; height: number },
  view: { width: number; height: number },
  minScale: number,
  maxScale: number
): { scale: number; x: number; y: number } {
  const scale = clampScale(Math.min(1, view.width / bounds.width, view.height / bounds.height), minScale, maxScale);
  return {
    scale,
    x: (view.width - bounds.width * scale) / 2 - bounds.left * scale,
    y: (view.height - bounds.height * scale) / 2 - bounds.top * scale,
  };
}

/** İki parmak arası mesafe (piksel) — pinch-zoom oranını hesaplamak için. */
export function touchDistance(event: GestureResponderEvent): number {
  const [a, b] = event.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/** İki parmağın orta noktası (piksel) — pinch-zoom'un odak noktası. */
export function touchMidpoint(event: GestureResponderEvent): { x: number; y: number } {
  const [a, b] = event.nativeEvent.touches;
  return { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 };
}
