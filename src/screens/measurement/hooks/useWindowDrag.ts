import { useRef, useState } from 'react';
import { Animated } from 'react-native';

import type { CanvasPoint } from '../components/windowLayoutGeometry';

/**
 * Seçili pencereyi sürüklerken biriken yerel durum (G10f, contract §7m).
 * `useCanvasViewport`ten ayrı dosyada — o hook zaten kaydırma/zoom
 * jestinin KARARINI veriyor (hangi mod: pan/windowDrag/zoom), bu hook
 * yalnız "windowDrag" modundayken taşınan pencerenin OFSETİNİ tutuyor.
 * İkisi birleşik tek dosyada 300 satırı aşıyordu (kod disiplini:
 * "dosya 300+ satır → böl").
 *
 * **Sürükleme sırasında store'a YAZILMAZ** (contract: "geçmişe tek
 * kayıt"). Parmak deltası `dragOffsetX/Y` adlı `Animated.Value`lere
 * yazılır; `finish(true, boxWidth)` parmak NORMAL kalktığında çağrılır ve
 * TEK `onMoveWindow` çağrısı yapar. `finish(false, ...)` (sistem gesture'ı
 * zorla kestiğinde ya da 2. parmak geldiğinde) konumu YAZMADAN iptal eder.
 */
export function useWindowDrag(onMoveWindow: (windowId: string, position: CanvasPoint) => void) {
  const [draggingWindowId, setDraggingWindowId] = useState<string | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const startPositionRef = useRef<CanvasPoint | null>(null);
  const startPageRef = useRef<CanvasPoint>({ x: 0, y: 0 });
  const offsetPxRef = useRef<CanvasPoint>({ x: 0, y: 0 });
  const offsetXAnim = useRef(new Animated.Value(0)).current;
  const offsetYAnim = useRef(new Animated.Value(0)).current;

  // Her render'da güncellenen "canlı" callback — `finish` bir `useMemo`
  // içinden (`useCanvasViewport`in `PanResponder`ı) çağrılabildiği için
  // kapanışın en güncel `onMoveWindow`u görmesi gerekiyor (stale closure'a
  // karşı standart çözüm, `useCanvasViewport`teki diğer ref'lerle aynı desen).
  const onMoveWindowRef = useRef(onMoveWindow);
  onMoveWindowRef.current = onMoveWindow;

  /** Sürükleme başlar — pencerenin BAŞLANGIÇ konumu ve dokunuşun sayfa konumu kaydedilir. */
  function begin(windowId: string, startPosition: CanvasPoint, pageX: number, pageY: number) {
    draggingIdRef.current = windowId;
    startPositionRef.current = startPosition;
    startPageRef.current = { x: pageX, y: pageY };
    setDraggingWindowId(windowId);
  }

  /**
   * Her `onPanResponderMove`de çağrılır. `scale` o anki viewport ölçeği —
   * parmak deltası buna bölünür ki pencere zoom altında da parmağın altında
   * kalsın (contract: "zoom altında doğru").
   */
  function move(pageX: number, pageY: number, scale: number) {
    const dx = (pageX - startPageRef.current.x) / scale;
    const dy = (pageY - startPageRef.current.y) / scale;
    offsetPxRef.current = { x: dx, y: dy };
    offsetXAnim.setValue(dx);
    offsetYAnim.setValue(dy);
  }

  /**
   * Sürüklemeyi bitirir. `commit` true ve `boxWidth` geçerliyse piksel
   * ofseti `canvasPosition` birimine çevrilip `onMoveWindow` çağrılır —
   * `moveWindowInRooms`in kendi no-op kontrolü "hareket etmedi" durumunu
   * zaten eliyor (aynı konum → geçmişe yazılmaz), burada ayrıca kontrol
   * gerekmiyor.
   */
  function finish(commit: boolean, boxWidth: number) {
    const draggedId = draggingIdRef.current;
    const startPosition = startPositionRef.current;
    if (commit && draggedId !== null && startPosition !== null && boxWidth > 0) {
      onMoveWindowRef.current(draggedId, {
        x: startPosition.x + offsetPxRef.current.x / boxWidth,
        y: startPosition.y + offsetPxRef.current.y / boxWidth,
      });
    }

    offsetXAnim.setValue(0);
    offsetYAnim.setValue(0);
    offsetPxRef.current = { x: 0, y: 0 };
    startPositionRef.current = null;
    draggingIdRef.current = null;
    setDraggingWindowId(null);
  }

  /** Yalnız SÜRÜKLENEN pencerenin wrapper'ına uygulanacak ek ötelenme. */
  const dragOffsetStyle = {
    transform: [{ translateX: offsetXAnim }, { translateY: offsetYAnim }],
  };

  return { draggingWindowId, dragOffsetStyle, begin, move, finish };
}
