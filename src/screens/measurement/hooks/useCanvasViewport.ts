import { useMemo, useRef } from 'react';
import { Animated, type GestureResponderEvent, PanResponder } from 'react-native';

/** Zoom sınırları. Altına inilirse 44dp dokunma hedefi okunmaz olur, üstü de gereksiz. */
const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

/** `+` / `−` düğmelerinin adımı. */
const STEP = 1.25;

/**
 * Tek parmakla kaydırmanın başlaması için gereken en küçük hareket (dp).
 * Bunun altındaki hareketler **dokunma** sayılır ve alttaki `Pressable`lara
 * (ölçü kutuları) gider — yoksa parmak bir iki piksel kaysa bile ölçü
 * girişi açılmaz olurdu.
 */
const PAN_THRESHOLD = 8;

interface Viewport {
  scale: number;
  x: number;
  y: number;
}

function clampScale(value: number): number {
  return Math.min(Math.max(value, MIN_SCALE), MAX_SCALE);
}

function touchDistance(event: GestureResponderEvent): number {
  const [a, b] = event.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

function touchMidpoint(event: GestureResponderEvent): { x: number; y: number } {
  const [a, b] = event.nativeEvent.touches;
  return { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2 };
}

/**
 * Tuvalin kaydırma ve zoom durumu (contract §7k — sahibi 2026-09-11'de açtı;
 * §8'de "Faz 0'da yapılmayacak, gerekirse PM açar" diye duruyordu).
 *
 * **Kilitli karar: tuval zoom'lanır, pencereler sabit kalır.** Bu §7e'nin
 * mevcut kararının doğal devamı: pencereler birbirine göre ölçeklenmiyor,
 * çünkü 60 cm'lik bir pencere 400 cm'liğin yanında kutunun %15'i olur ve
 * sayıları 44dp dokunma hedefine sığmaz (F0-10). Pencereyi tek tek parmakla
 * küçültmek aynı kuralı kullanıcının eliyle bozmak olurdu. Tuval zoom'u ise
 * her şeyi birlikte ölçekler: uzaklaşınca genel görünüm, yaklaşınca dokunma
 * hedefi geri gelir.
 *
 * **Neden `PanResponder` + `Animated`, `react-native-gesture-handler` değil:**
 * GH bir native modül; eklemek yeni bir Gradle derlemesi demek ve Faz 0'ın
 * geçerli derlemesini geçersiz kılar. `PanResponder` RN'in içinde, çok
 * dokunuşu `nativeEvent.touches`tan okuyabiliyor. Dönüşüm `Animated.Value`
 * üzerinden **native sürücüyle** uygulanıyor; böylece her karede React
 * yeniden render olmuyor.
 *
 * **Zoom odak noktası korunur:** iki parmağın ortası ekranda sabit kalır.
 * `transformOrigin: 'top left'` ile ekran = öteleme + ölçek × dünya olduğu
 * için yeni öteleme `odak − k × (odak − öteleme)` formülünden geliyor.
 */
export function useCanvasViewport() {
  // Gerçek değerler ref'te: `Animated.Value`den senkron okuma yok, ama
  // hesaplar (odaklı zoom, sığdır) anlık değere ihtiyaç duyuyor.
  const viewport = useRef<Viewport>({ scale: 1, x: 0, y: 0 });

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const xAnim = useRef(new Animated.Value(0)).current;
  const yAnim = useRef(new Animated.Value(0)).current;

  /** Son kare ile karşılaştırma için: pinch mesafesi ve tek parmak konumu. */
  const gesture = useRef<{ distance: number | null; lastX: number; lastY: number }>({
    distance: null,
    lastX: 0,
    lastY: 0,
  });

  function apply(next: Viewport) {
    viewport.current = next;
    scaleAnim.setValue(next.scale);
    xAnim.setValue(next.x);
    yAnim.setValue(next.y);
  }

  /** Verilen ekran noktasını sabit tutarak ölçeği değiştirir. */
  function zoomAround(nextScale: number, focusX: number, focusY: number) {
    const current = viewport.current;
    const clamped = clampScale(nextScale);
    const ratio = clamped / current.scale;
    apply({
      scale: clamped,
      x: focusX - ratio * (focusX - current.x),
      y: focusY - ratio * (focusY - current.y),
    });
  }

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Dokunmanın kendisi asla yakalanmaz: ölçü kutularına gitmeli.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (event, gestureState) => {
          if (event.nativeEvent.touches.length >= 2) return true;
          return Math.abs(gestureState.dx) > PAN_THRESHOLD || Math.abs(gestureState.dy) > PAN_THRESHOLD;
        },
        onPanResponderGrant: (event) => {
          gesture.current.distance = null;
          const touch = event.nativeEvent.touches[0];
          if (touch !== undefined) {
            gesture.current.lastX = touch.pageX;
            gesture.current.lastY = touch.pageY;
          }
        },
        onPanResponderMove: (event) => {
          const touches = event.nativeEvent.touches;

          if (touches.length >= 2) {
            const distance = touchDistance(event);
            const midpoint = touchMidpoint(event);
            const previous = gesture.current.distance;
            // İlk iki parmaklı kare yalnız referans alır; oranı hesaplamak
            // için önceki mesafe lazım.
            if (previous !== null && previous > 0) {
              zoomAround((viewport.current.scale * distance) / previous, midpoint.x, midpoint.y);
            }
            gesture.current.distance = distance;
            // Parmaklardan biri kalkınca kaydırma sıçramasın diye tek parmak
            // referansı da güncel tutuluyor.
            gesture.current.lastX = midpoint.x;
            gesture.current.lastY = midpoint.y;
            return;
          }

          const touch = touches[0];
          if (touch === undefined) return;
          // İki parmaktan tek parmağa düşüldüyse referansı sıfırla.
          if (gesture.current.distance !== null) {
            gesture.current.distance = null;
            gesture.current.lastX = touch.pageX;
            gesture.current.lastY = touch.pageY;
            return;
          }

          const current = viewport.current;
          apply({
            scale: current.scale,
            x: current.x + (touch.pageX - gesture.current.lastX),
            y: current.y + (touch.pageY - gesture.current.lastY),
          });
          gesture.current.lastX = touch.pageX;
          gesture.current.lastY = touch.pageY;
        },
        onPanResponderRelease: () => {
          gesture.current.distance = null;
        },
        onPanResponderTerminate: () => {
          gesture.current.distance = null;
        },
      }),
    []
  );

  /** `+` düğmesi — görüntü alanının ortasına göre yakınlaştırır. */
  function zoomIn(viewWidth: number, viewHeight: number) {
    zoomAround(viewport.current.scale * STEP, viewWidth / 2, viewHeight / 2);
  }

  /** `−` düğmesi. */
  function zoomOut(viewWidth: number, viewHeight: number) {
    zoomAround(viewport.current.scale / STEP, viewWidth / 2, viewHeight / 2);
  }

  /**
   * "SIĞDIR" — içeriğin tamamı görünecek ölçeğe iner ve ortalar.
   *
   * İçerik görüntü alanına zaten sığıyorsa ölçek 1'e döner (büyütmez): amaç
   * "her şeyi göster", "ekranı doldur" değil.
   */
  function fit(viewWidth: number, viewHeight: number, contentWidth: number, contentHeight: number) {
    if (viewWidth <= 0 || viewHeight <= 0 || contentWidth <= 0 || contentHeight <= 0) {
      apply({ scale: 1, x: 0, y: 0 });
      return;
    }
    const scale = clampScale(Math.min(1, viewWidth / contentWidth, viewHeight / contentHeight));
    apply({
      scale,
      x: (viewWidth - contentWidth * scale) / 2,
      y: (viewHeight - contentHeight * scale) / 2,
    });
  }

  const animatedStyle = {
    transform: [{ translateX: xAnim }, { translateY: yAnim }, { scale: scaleAnim }],
  };

  return { panHandlers: panResponder.panHandlers, animatedStyle, zoomIn, zoomOut, fit };
}
