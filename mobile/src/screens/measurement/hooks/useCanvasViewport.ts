import { type MutableRefObject, useCallback, useMemo, useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

import { SELECTION_INSET_RATIO } from '../../../theme/layout';
import {
  type CanvasPoint,
  hitTestWindow,
  pageToViewPoint,
  type PositionedWindow,
  scrollToRevealWindow,
  windowsContentBounds,
  windowWorldBox,
} from '../components/windowLayoutGeometry';
import { useWindowDrag } from './useWindowDrag';
import { clampScale, fitTransform, touchDistance, touchMidpoint } from './viewportMath';

/** Zoom sınırları. Altına inilirse 44dp dokunma hedefi okunmaz olur, üstü de gereksiz. */
const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

/** `+` / `−` düğmelerinin adımı. */
const STEP = 1.25;

/**
 * Tek parmakla kaydırmanın (ya da pencere sürüklemenin) başlaması için
 * gereken en küçük hareket (dp). Bunun altındaki hareketler **dokunma**
 * sayılır ve alttaki `Pressable`lara (ölçü kutuları, pencere seçimi) gider
 * — yoksa parmak bir iki piksel kaysa bile ölçü girişi açılmaz olurdu.
 */
const PAN_THRESHOLD = 8;

/** `CanvasGrid`in de kullandığı ortak şekil (G10j-2, contract §7m) — dışa açık. */
export interface Viewport {
  scale: number;
  x: number;
  y: number;
}

/** Bir tek-parmak hareketinin ne yaptığına dair karar — eşik aşılınca verilir. */
type GestureMode = 'idle' | 'pan' | 'windowDrag' | 'zoom';

/**
 * RN'in gesture responder olayına eklediği `touchHistory` — responder'dan
 * BAĞIMSIZ tutulan dokunma geçmişi (G10g-1c, contract §7m "1c"). TS
 * tipleri bunu tanımıyor (yalnız Flow'da var, `CoreEventTypes.js`), bu
 * yüzden burada elle tanımlanıp olay `unknown` üzerinden cast ediliyor.
 */
interface TouchHistoryRecord {
  startPageX: number;
  startPageY: number;
}
interface TouchHistory {
  indexOfSingleActiveTouch: number;
  touchBank: readonly TouchHistoryRecord[];
}

interface UseCanvasViewportOptions {
  /** Seçili odanın pencereleri — jest ayrımı ve "SIĞDIR" bunları okur. */
  windows: readonly PositionedWindow[];
  /** Tuvalde şu an seçili pencere; yalnız BUNUN üstünde başlayan sürükleme pencereyi taşır. */
  selectedWindowId: string | null;
  /** `LAYOUT.windowBox`ten hesaplanan, o anki kutu genişliği (px). */
  boxWidth: number;
  /** Tuval iç boşluğu, PİKSEL (oran değil — `CanvasContent` `wrapSize` ile çarpıp veriyor). */
  padding: { top: number; right: number; bottom: number; left: number };
  /**
   * Görüntü alanının `measureInWindow` ile ölçülen SAYFA kökeni (G10g-1c,
   * contract §7m "1c"). `CanvasContent` bunu `onLayout`ta (düzen/panel
   * değişince de) güncel tutar; jest ayrımı dokunma geçmişindeki başlangıç
   * noktasını buna göre yerel konuma çevirmek için okur.
   */
  viewOriginRef: MutableRefObject<CanvasPoint>;
  /** Sürükleme bitince (eşik aşıldıysa) çağrılır — `measurementStore.moveWindow`. */
  onMoveWindow: (windowId: string, position: CanvasPoint) => void;
  /** Salt okunur (kilitli sipariş): seçili pencereyi sürükleme kapalı, yalnız kaydırma/zoom (L2). */
  windowDragDisabled?: boolean;
  /*
   * Aşağıdakiler telefon ölçü ekranı içindir (Telefon T0); verilmezse tabletin davranışı.
   */
  /** Zoom alt sınırı: çok parçalı pencere dar ekrana 0,5'in altında sığar. */
  minScale?: number;
  /** `true`: iki parmağın orta noktası sayfa değil görüntü alanı koordinatıyla odak olur. */
  focusInViewCoords?: boolean;
  /** Parmakla kaydırma/zoom sonucunu sınırlar (içerik ekrandan kaçmasın). */
  constrain?: (viewport: Viewport) => Viewport;
  /** `true` iken tek parmak görüntüyü oynatmaz (sığmışken kaydırma pencere değiştirir). */
  isPanLocked?: () => boolean;
  /** Yakalanan hareket normal bittiğinde; `dx`/`dy` hareketin toplamı. */
  onGestureEnd?: (gesture: { mode: 'pan' | 'zoom'; dx: number; dy: number }) => void;
}

/**
 * Tuvalin kaydırma, zoom VE seçili pencereyi sürükleme JEST KARARI
 * (contract §7k + G10f'in §7m'de genişlettiği hali — §7k'nin "pencereyi
 * parmakla taşıma yok" kararını ezer, gerekçe aynı kalıyor: pencereler
 * birbirine göre ÖLÇEKLENMİYOR, yalnız KONUMU değişiyor). Sürüklenen
 * pencerenin OFSET durumu ayrı bir hook'ta (`useWindowDrag`) — bu dosya
 * 300 satırı ikisi birleşikken aşıyordu (kod disiplini: "dosya 300+ satır
 * → böl"); burada yalnız jestin KARARI veriliyor, ofseti o hook tutuyor.
 *
 * **Kök neden düzeltmesi (G10f, sahibi 2026-09-14 bulgusu):** jest
 * yakalayıcı önceden pencereleri saran İÇERİK KAPSAYICISINA bağlıydı, tüm
 * GÖRÜNTÜ ALANINA değil — boş alana dokunup sürüklemek hiçbir şey
 * yapmıyordu, kapsayıcıya denk gelen hareket TÜM pencereleri birlikte
 * kaydırıyordu. `panHandlers` artık `CanvasContent`'in tüm görüntü
 * alanını kaplayan sarmalayıcısına bağlanıyor (çağıran taraf).
 *
 * **Jest ayrımı** (tek parmak, 8dp eşiği aşılınca — `onMoveShouldSetPanResponder`):
 * dokunma SEÇİLİ pencerenin üstünde başladıysa `windowDrag`, başka yerde
 * başladıysa `pan` (mevcut G8 davranışı); 2+ parmak her zaman `zoom`,
 * eşiksiz; eşiğin altı hiç yakalanmaz (alttaki `Pressable`lara gider —
 * ölçü kutuları, pencere seçimi, F0-10 bozulmaz). Hangi pencerenin
 * üstünde başladığı `hitTestWindow` (saf fonksiyon, testli) ile hesaplanır.
 *
 * **Kök neden düzeltmesi — iki yanlış hipotez sonra (G10g-1b/1c, contract
 * §7m).** Dokunma pencerenin kendi `Pressable`'ında başladığında responder'ı
 * o `Pressable` alıyor, ata View'ın `onStartShouldSetPanResponder`'ı HİÇ
 * çağrılmıyor — bu yüzden start el sıkışmasında yakalanan bir başlangıç
 * noktasına ("1"in `locationX/Y`si, "1b"nin `gestureState.x0/y0`si)
 * güvenilemez. "1b" ayrıca cihazda ÇÜRÜDÜ: RN'in `PanResponder.js`
 * kaynağında (satır 296-308, 466-472) `gestureState.x0/y0` yalnız
 * `onResponderGrant`te (responder GERÇEKTEN alındıktan SONRA) doluyor;
 * karar anında (`onMoveShouldSetPanResponder`) hep `0`. Geçici log ile
 * cihazda doğrulandı.
 *
 * **Onaylı düzeltme ("1c"):** başlangıç noktası RN'in responder'dan
 * BAĞIMSIZ tuttuğu dokunma geçmişinden okunur —
 * `event.touchHistory.touchBank[touchHistory.indexOfSingleActiveTouch]`nin
 * `startPageX/startPageY`si. Bu değer capture fazında her dokunuşta
 * güncellendiği için (`ResponderEventPlugin`), responder kimde olursa olsun
 * doğru. Cihazda `touch.pageX − gestureState.dx` yedek yoluyla karşılaştırıldı
 * (`dx` da capture fazında responder'dan bağımsız güncelleniyor, 8dp eşiği
 * zaten ona dayanıyordu) — ikisi TAM AYNI değeri verdi, `touchHistory` yolu
 * kullanıldı (PM'in tercih sırası). Görüntü alanının `measureInWindow`
 * kökeni (`viewOriginRef`, düzen/panel değişince yeniden ölçülür)
 * `pageToViewPoint` ile düşülür, sonuç `hitTestWindow`a verilir (o zaten
 * zoom/ötelemeyi tersine çeviriyor).
 *
 * Diğer davranışlar (`PanResponder` + `Animated`, native modül yok, zoom
 * odak noktası, sınırlar) değişmedi.
 */
export function useCanvasViewport({
  windows,
  selectedWindowId,
  boxWidth,
  padding,
  viewOriginRef,
  onMoveWindow,
  windowDragDisabled = false,
  minScale = MIN_SCALE,
  focusInViewCoords = false,
  constrain,
  isPanLocked,
  onGestureEnd,
}: UseCanvasViewportOptions) {
  // Gerçek değerler ref'te: `Animated.Value`den senkron okuma yok, ama
  // hesaplar (odaklı zoom, sığdır, jest ayrımı) anlık değere ihtiyaç duyuyor.
  const viewport = useRef<Viewport>({ scale: 1, x: 0, y: 0 });

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const xAnim = useRef(new Animated.Value(0)).current;
  const yAnim = useRef(new Animated.Value(0)).current;

  // Izgaranın abone listesi (G10j-2, contract §7m — §7k'nin "ızgara sabit"
  // kararını ezen sahibi kararı 2026-09-14). `CanvasGrid` `apply()`in HER
  // çağrısında (pan/zoom karesi) bunu dinler ve KENDİ küçük alt ağacını
  // yeniden render eder — pencereler, panel, ekranın geri kalanı hâlâ
  // `Animated.Value` + native transform'la hareket ediyor, React render'a
  // GİRMİYOR (bu liste sadece ızgaraya özel). Reanimated shared value
  // KULLANILMADI: paket kurulu olsa da (Skia'nın peer dependency'si,
  // Faz 0 iskeletinden beri `package.json`'da) JS'te hiç kullanılmıyor ve
  // native derlemeye ONUNLA girdiği doğrulanamıyor — contract "yeni
  // bağımlılık/native modül gerekiyorsa DUR" diyor, güvenli taraf seçildi.
  const gridListeners = useRef(new Set<(viewport: Viewport) => void>()).current;

  /** Son kare ile karşılaştırma için: pinch mesafesi ve tek parmak konumu. */
  const gesture = useRef<{ distance: number | null; lastX: number; lastY: number }>({
    distance: null,
    lastX: 0,
    lastY: 0,
  });

  // Her render'da güncellenen "canlı" değerler — `PanResponder`
  // `useMemo(..., [])` ile TEK SEFER kuruluyor (native sürücü + kapanış
  // tutarlılığı için), callback'lerin içi bu yüzden en güncel `windows`/
  // `selectedWindowId`/`boxWidth`/`padding`i doğrudan okuyamaz — ref'e
  // yazıp oradan okunuyor (stale closure'a karşı standart çözüm).
  const windowsRef = useRef(windows);
  windowsRef.current = windows;
  const selectedWindowIdRef = useRef(selectedWindowId);
  selectedWindowIdRef.current = selectedWindowId;
  const boxWidthRef = useRef(boxWidth);
  boxWidthRef.current = boxWidth;
  const windowDragDisabledRef = useRef(windowDragDisabled);
  windowDragDisabledRef.current = windowDragDisabled;
  const paddingRef = useRef(padding);
  paddingRef.current = padding;

  const phoneOptionsRef = useRef({ minScale, focusInViewCoords, constrain, isPanLocked, onGestureEnd });
  phoneOptionsRef.current = { minScale, focusInViewCoords, constrain, isPanLocked, onGestureEnd };
  /** Bu harekette ikinci parmak değdi mi (sonradan tek parmağa düşse de "zoom" sayılır). */
  const pinchedRef = useRef(false);

  // Jest ayrımı durumu.
  const modeRef = useRef<GestureMode>('idle');

  const drag = useWindowDrag(onMoveWindow);

  function apply(next: Viewport) {
    viewport.current = next;
    scaleAnim.setValue(next.scale);
    xAnim.setValue(next.x);
    yAnim.setValue(next.y);
    gridListeners.forEach((listener) => listener(next));
  }

  /** Izgaranın İLK render'ı için anlık değer (G10j-2) — `getViewport().current` zaten güncel tutuluyor. */
  const getViewport = useCallback(() => viewport.current, []);

  /** `CanvasGrid` bunu `useEffect`te çağırıp abone olur/olmaktan çıkar. */
  const subscribeViewport = useCallback(
    (listener: (viewport: Viewport) => void) => {
      gridListeners.add(listener);
      return () => {
        gridListeners.delete(listener);
      };
    },
    [gridListeners]
  );

  /** Parmak ya da düğme kaynaklı değişiklik: varsa çağıranın sınırından geçer. */
  function applyGesture(next: Viewport) {
    apply(phoneOptionsRef.current.constrain?.(next) ?? next);
  }

  /** Verilen ekran noktasını sabit tutarak ölçeği değiştirir. */
  function zoomAround(nextScale: number, focusX: number, focusY: number) {
    const current = viewport.current;
    const clamped = clampScale(nextScale, phoneOptionsRef.current.minScale, MAX_SCALE);
    const ratio = clamped / current.scale;
    applyGesture({
      scale: clamped,
      x: focusX - ratio * (focusX - current.x),
      y: focusY - ratio * (focusY - current.y),
    });
  }

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Dokunmanın kendisi asla yakalanmaz: ölçü kutularına/pencere
        // seçimine gitmeli. Başlangıç noktası burada KAYDEDİLMEZ — dokunma
        // pencerenin kendi `Pressable`'ında başlarsa bu handler hiç
        // çağrılmıyor (G10g-1b/1c kök nedeni). `onMoveShouldSetPanResponder`
        // isabet testi için dokunma geçmişini (`touchHistory`) okuyor, start
        // el sıkışmasına bağlı değil.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (event, gestureState) => {
          if (event.nativeEvent.touches.length >= 2) {
            modeRef.current = 'zoom';
            return true;
          }

          const crossedThreshold =
            Math.abs(gestureState.dx) > PAN_THRESHOLD || Math.abs(gestureState.dy) > PAN_THRESHOLD;
          if (!crossedThreshold) return false;

          // Başlangıç sayfa noktası: RN'in responder'dan BAĞIMSIZ tuttuğu
          // dokunma geçmişi (G10g-1c, contract §7m "1c" — cihazda doğrulandı,
          // `gestureState.x0/y0` karar anında hep 0 döndüğü için kullanılamaz).
          const touchHistory = (event as unknown as { touchHistory: TouchHistory }).touchHistory;
          const startRecord = touchHistory?.touchBank?.[touchHistory.indexOfSingleActiveTouch];

          const selectedId = selectedWindowIdRef.current;
          const hitId =
            startRecord !== undefined
              ? hitTestWindow(
                  pageToViewPoint({ x: startRecord.startPageX, y: startRecord.startPageY }, viewOriginRef.current),
                  viewport.current,
                  paddingRef.current,
                  boxWidthRef.current,
                  windowsRef.current,
                  selectedId
                )
              : null;
          modeRef.current = hitId !== null && hitId === selectedId && !windowDragDisabledRef.current ? 'windowDrag' : 'pan';
          return true;
        },
        onPanResponderGrant: (event) => {
          gesture.current.distance = null;
          pinchedRef.current = false;
          const touch = event.nativeEvent.touches[0];
          if (touch === undefined) return;
          gesture.current.lastX = touch.pageX;
          gesture.current.lastY = touch.pageY;

          if (modeRef.current === 'windowDrag' && selectedWindowIdRef.current !== null) {
            const target = windowsRef.current.find((win) => win.id === selectedWindowIdRef.current);
            if (target !== undefined) drag.begin(target.id, target.canvasPosition, touch.pageX, touch.pageY);
          }
        },
        onPanResponderMove: (event) => {
          const touches = event.nativeEvent.touches;

          if (touches.length >= 2) {
            // İkinci parmak sürükleme sırasında geldiyse: yarım kalan
            // taşımayı İPTAL et (konumu YAZMA), zoom'a geç. Parmağın
            // gerçek niyeti belirsizleşti (palm-rest ihtimali de var).
            if (modeRef.current === 'windowDrag') drag.finish(false, boxWidthRef.current);
            modeRef.current = 'zoom';
            pinchedRef.current = true;

            const distance = touchDistance(event);
            const midpoint = touchMidpoint(event);
            const previous = gesture.current.distance;
            // İlk iki parmaklı kare yalnız referans alır; oranı hesaplamak
            // için önceki mesafe lazım.
            if (previous !== null && previous > 0) {
              const origin = phoneOptionsRef.current.focusInViewCoords ? viewOriginRef.current : { x: 0, y: 0 };
              zoomAround((viewport.current.scale * distance) / previous, midpoint.x - origin.x, midpoint.y - origin.y);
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
          // İki parmaktan tek parmağa düşüldüyse referansı sıfırla, kalan
          // hareketi PAN olarak sürdür (yarım kalmış bir windowDrag zaten
          // 2 parmağa geçişte iptal edildi).
          if (gesture.current.distance !== null) {
            gesture.current.distance = null;
            gesture.current.lastX = touch.pageX;
            gesture.current.lastY = touch.pageY;
            modeRef.current = 'pan';
            return;
          }

          if (modeRef.current === 'windowDrag') {
            drag.move(touch.pageX, touch.pageY, viewport.current.scale);
            return;
          }

          const current = viewport.current;
          if (phoneOptionsRef.current.isPanLocked?.() !== true) {
            applyGesture({
              scale: current.scale,
              x: current.x + (touch.pageX - gesture.current.lastX),
              y: current.y + (touch.pageY - gesture.current.lastY),
            });
          }
          gesture.current.lastX = touch.pageX;
          gesture.current.lastY = touch.pageY;
        },
        onPanResponderRelease: (_event, gestureState) => {
          gesture.current.distance = null;
          drag.finish(true, boxWidthRef.current);
          modeRef.current = 'idle';
          phoneOptionsRef.current.onGestureEnd?.({
            mode: pinchedRef.current ? 'zoom' : 'pan',
            dx: gestureState.dx,
            dy: gestureState.dy,
          });
        },
        onPanResponderTerminate: () => {
          // Sistem gesture'ı zorla kesti (ör. bildirim çekmecesi) — parmağın
          // gerçekte nereye gittiği belirsiz, konumu YAZMADAN iptal ediyoruz.
          gesture.current.distance = null;
          drag.finish(false, boxWidthRef.current);
          modeRef.current = 'idle';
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
   * "SIĞDIR" — içeriğin tamamı görünecek ölçeğe iner ve ortalar. İçerik
   * boyutu artık `onLayout`tan değil, pencerelerin GERÇEK KONUMLARINDAN
   * hesaplanıyor (G10f, contract §7m) — pencereler mutlak konumlandığı
   * için (`position:absolute`) kapsayıcının kendi `onLayout` ölçüsü artık
   * anlamsız (bkz. `windowsContentBounds` JSDoc'u). Sınır kutusu negatif köke de uzanır (Revize AF/4).
   *
   * İçerik görüntü alanına zaten sığıyorsa ölçek 1'e döner (büyütmez): amaç
   * "her şeyi göster", "ekranı doldur" değil.
   */
  function fit(viewWidth: number, viewHeight: number): Viewport {
    const bounds = windowsContentBounds(windowsRef.current, boxWidthRef.current, paddingRef.current);
    const next =
      viewWidth <= 0 || viewHeight <= 0 || bounds.width <= 0 || bounds.height <= 0
        ? { scale: 1, x: 0, y: 0 }
        : fitTransform(bounds, { width: viewWidth, height: viewHeight }, phoneOptionsRef.current.minScale, MAX_SCALE);
    apply(next);
    return next;
  }

  /**
   * "Pencere Ekle" sonrası yeni pencere görüntü alanının dışındaysa görüntüyü
   * kaydırır, zoom değişmez (G10g-3, contract §7m). Yalnız çağıran tarafın
   * (`CanvasContent.handleTemplateSelect`) EKLEME anında çağırdığı imperatif
   * bir fonksiyon — geri al/seçim değişikliği gibi başka hiçbir olay bunu
   * tetiklemiyor (contract: "geri al ile gelen pencere için uygulanmaz").
   */
  function revealWindow(win: PositionedWindow, viewWidth: number, viewHeight: number) {
    if (viewWidth <= 0 || viewHeight <= 0 || boxWidthRef.current <= 0) return;
    const selectionInset = {
      top: boxWidthRef.current * SELECTION_INSET_RATIO.top,
      right: boxWidthRef.current * SELECTION_INSET_RATIO.right,
      bottom: boxWidthRef.current * SELECTION_INSET_RATIO.bottom,
      left: boxWidthRef.current * SELECTION_INSET_RATIO.left,
    };
    const worldBox = windowWorldBox(
      win,
      boxWidthRef.current,
      paddingRef.current,
      selectionInset
    );
    apply(scrollToRevealWindow(worldBox, viewport.current, { width: viewWidth, height: viewHeight }));
  }

  const animatedStyle = {
    transform: [{ translateX: xAnim }, { translateY: yAnim }, { scale: scaleAnim }],
  };

  return {
    panHandlers: panResponder.panHandlers,
    animatedStyle,
    zoomIn,
    zoomOut,
    fit,
    setViewport: apply,
    zoomTo: zoomAround,
    revealWindow,
    draggingWindowId: drag.draggingWindowId,
    dragOffsetStyle: drag.dragOffsetStyle,
    getViewport,
    subscribeViewport,
  };
}
