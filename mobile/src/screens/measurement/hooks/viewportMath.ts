import type { GestureResponderEvent } from 'react-native';

/**
 * `useCanvasViewport`in saf yardımcıları — ayrı dosyada, hook zaten 300
 * satırı aşıyordu (kod disiplini: "dosya 300+ satır → böl").
 */

/** Verilen ölçeği `[min, max]` aralığına kırpar. */
export function clampScale(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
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
