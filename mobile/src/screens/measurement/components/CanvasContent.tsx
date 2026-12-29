import { useEffect, useRef, useState } from 'react';
import { Animated, type LayoutChangeEvent, useWindowDimensions, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import { segmentLabel } from '@shared/domain/measurement';
import type { Measurement, Window } from '@shared/domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_PADDING, clampWidth, LAYOUT } from '../../../theme/layout';
import { windowFrameHeight, windowWidthUnits } from '@shared/drawing/windowWidth';
import { useReadOnly } from '../readOnlyContext';
import { shouldAutoFit } from '../hooks/autoFitRule';
import { useCanvasViewport } from '../hooks/useCanvasViewport';
import { CanvasGrid } from './CanvasGrid';
import { ProductQuickModal } from './ProductQuickModal';
import { type FieldTarget, WindowFrame } from './WindowFrame';
import type { CanvasPoint } from './windowLayoutGeometry';
import { ZoomControls } from './ZoomControls';

/**
 * Şu an tuş takımıyla düzenlenen ölçü alanı (G4, contract §7f).
 * `rect`, kutunun `measureInWindow` ile ölçülen ekran dikdörtgeni — tuş
 * takımının konumu buradan hesaplanır (elle eşleştirilmez).
 *
 * Alan bir parçanın GENİŞLİĞİ ya da pencerenin sol/sağ YÜKSEKLİĞİ olabilir
 * (F0-3, F0-4); `target` hangisi olduğunu söyler. Tuş takımı, biçimlendirme
 * ve `?` davranışı hepsinde birebir aynı — tek fark değerin nereye yazıldığı.
 */
interface ActiveField {
  windowId: string;
  target: FieldTarget;
  rect: Rect;
  label: string;
  currentValue: Measurement;
}

/** Pencereye geometrinin ihtiyaç duyduğu kutu genişliğini ve yüksekliğini (taban kutu biriminde) ekler. */
function withBoxUnits(win: Window, baseBoxDp: number) {
  return {
    id: win.id,
    canvasPosition: win.canvasPosition,
    widthUnits: windowWidthUnits(win, baseBoxDp),
    heightUnits: baseBoxDp > 0 ? windowFrameHeight(win, baseBoxDp) / baseBoxDp : 0,
  };
}

/** Ölçü bu süre değişmeyince tuval yerleşmiş sayılır ve otomatik Sığdır uygulanır (K3). */
const AUTO_FIT_SETTLE_MS = 150;

/** Tuş takımının `key`i: alan değişince takım sıfırdan açılsın. */
function fieldKey(target: FieldTarget): string {
  if (target.kind === 'width') return `width-${target.segmentId}`;
  return `height-${target.side}`;
}

/**
 * Orta tuval alanının içeriği: "Pencere Ekle" tetikleyicisi, seçili odanın pencerelerinin **ölçekli render**i (F0-5, F0-6, F0-10 —
 * contract §7e), genişlik girişi için sayısal tuş takımı (F0-7 — contract
 * §7f), pencere seçimi (F0-3, G5a — contract §7g) ve seçili pencereyi
 * sürükleyip taşıma (G10f — contract §7m).
 *
 * **Yerleşim G10f'te flex'ten MUTLAK KONUMA geçti.** Pencereler artık
 * `win.canvasPosition × boxWidth` ile mutlak konumlanıyor (`Window`
 * tipinde yeni alan) — eskiden `flex-row flex-wrap` kağıt üstünde otomatik
 * diziyordu, artık serbest bir tuval: konum yalnız sürükleyerek değişir.
 * `useCanvasViewport` bunun için `windows`/`selectedWindowId`/`boxWidth`/
 * `padding` alıyor ve jest ayrımını (kaydır mı, sürükle mi) kendisi yapıyor.
 *
 * Düzenlenmekte olan alan (`activeField`) yalnız bu component'e ait geçici UI durumu; başka hiçbir
 * component bunu bilmesi gerekmediği için `MeasurementScreen`'e
 * taşınmıyor (contract §1: domain dışı state ekranın üstüne taşınmaz,
 * yalnız gerektiği yerde tutulur). Pencere seçimi ise sağ panelle
 * paylaşılan gerçek bir seçim durumu olduğu için store'da tutuluyor —
 * `selectedRoomId`ile aynı mantık.
 */
interface CanvasContentProps {
  /**
   * Başlık şeridindeki "Pencere Ekle" bu sayacı artırır; değişimde pencere
   * eklenir ve görüntüye getirilir (görüntü alanını bilen yer burası, bu
   * yüzden eylem store'dan değil buradan çağrılıyor). Sayacın değeri
   * önemsiz, yalnız değişimi izleniyor — `closeKeypadSignal`la aynı desen.
   */
  addWindowSignal: number;
  /**
   * Bir oda satırının ⋮ menüsü açılmadan önce artırılan sayaç (G10k,
   * contract §7m: "iki geçici katman üst üste binmez") — `MeasurementScreen`
   * tetikliyor. Değer değiştiğinde açık `activeField` (tuş takımı) kapanır;
   * sayacın kendi değeri önemsiz, yalnız değişimi izleniyor.
   */
  closeKeypadSignal: number;
  /** Üç sütunun toplam genişliği: ızgara bu kadar çizilir, panel kapanırken açılan yer boş kalmaz. */
  rowWidth: number;
  /** İki panel de açıkken tuvale kalan genişlik. */
  baseWidth: number;
}

/** Tuval ölçüsü bu kadar değişmeden kalınca işlenir (ms). */
const LAYOUT_SETTLE_MS = 60;

export function CanvasContent({ addWindowSignal, closeKeypadSignal, rowWidth, baseWidth }: CanvasContentProps) {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);
  const setSegmentWidth = useMeasurementStore((state) => state.setSegmentWidth);
  const setWindowHeight = useMeasurementStore((state) => state.setWindowHeight);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const selectWindow = useMeasurementStore((state) => state.selectWindow);
  const commitEditingRoomName = useMeasurementStore((state) => state.commitEditingRoomName);
  const moveWindow = useMeasurementStore((state) => state.moveWindow);
  const openNote = useMeasurementStore((state) => state.openNote);
  const readOnly = useReadOnly();

  const [activeField, setActiveField] = useState<ActiveField | null>(null);
  // Perdeye dokununca açılan hızlı menü (Teslim J7): geçici UI durumu; panel kapalıyken de çalışsın diye burada.
  const [quickTarget, setQuickTarget] = useState<{ windowId: string; layerIds: string[] } | null>(null);
  const [wrapSize, setWrapSize] = useState({ width: 0, height: 0 });

  // G10k, contract §7m: bir oda satırının ⋮ menüsü açılırken tuş takımı
  // varsa kapanır. `closeKeypadSignal` yalnız bir sayaç — değeri değil
  // DEĞİŞİMİ önemli, bu yüzden bağımlılık dizisinde tek başına yeterli.
  useEffect(() => {
    setActiveField(null);
  }, [closeKeypadSignal]);
  const { width: screenWidth } = useWindowDimensions();

  // Görüntü alanının SAYFA kökeni (G10g-1c, contract §7m "1c") — jest
  // ayrımının isabet testi bunu okur (`useCanvasViewport`). `useRef` ile
  // tutuluyor: her değişiminde yeniden render tetiklemeye gerek yok, yalnız
  // `PanResponder`ın senkron okuyabileceği güncel bir değer lazım.
  const wrapRef = useRef<View>(null);
  const viewOriginRef = useRef<CanvasPoint>({ x: 0, y: 0 });

  // Taban EKRAN genişliği, orta sütunun ölçülen genişliği (`wrapSize.width`)
  // DEĞİL (G10a, contract §7m — PM cihaz taramasında bulundu). `LAYOUT.windowBox`
  // oranı tasarımın TÜM ekran genişliğinden çıkarıldı (bkz. `layout.ts`); orta
  // sütuna uygulanınca sol+sağ panel payı iki kez düşülmüş oluyordu — 1280dp
  // tablette ham değer 215'e inip `min` 270'e kırpılıyordu, doğrusu ~365dp
  // (1280 × 390/1366 ≈ 365, `min`/`max` [270, 510] aralığında sorunsuz kalıyor).
  // Yan etki istenen: paneller kapanınca (G10e) pencere boyu değişmez, yalnız
  // tuvalde yer açılır.
  const boxWidth = clampWidth(screenWidth, LAYOUT.windowBox);

  // İç boşluk PİKSEL cinsinden — hem pencere konumunu (padding sonrası
  // köken) hem "SIĞDIR"ın içerik boyutunu hesaplamak için (G10f).
  const paddingPx = {
    top: wrapSize.height * CANVAS_PADDING.top,
    right: wrapSize.width * CANVAS_PADDING.right,
    bottom: wrapSize.height * CANVAS_PADDING.bottom,
    // Panel açılıp kapanınca pencereler yerinden oynamasın diye iki panel açıkkenki genişlikten.
    left: baseWidth * CANVAS_PADDING.left,
  };

  // Geometri hesapları pencerenin KENDİ genişliğini (parça sayısıyla büyür,
  // §3e-2) `widthUnits` olarak alır.
  const positionedWindows = (selectedRoom?.windows ?? []).map((win) => withBoxUnits(win, boxWidth));

  const viewport = useCanvasViewport({
    windows: positionedWindows,
    selectedWindowId,
    boxWidth,
    padding: paddingPx,
    viewOriginRef,
    onMoveWindow: moveWindow,
    windowDragDisabled: readOnly,
  });

  // "Pencere Ekle" sinyali: ilk render'daki değer işlenmiş sayılır, yalnız
  // sonraki artışlar pencere ekler.
  const handledAddSignalRef = useRef(addWindowSignal);
  useEffect(() => {
    if (handledAddSignalRef.current === addWindowSignal) return;
    handledAddSignalRef.current = addWindowSignal;

    addWindow(boxWidth);
    // Yeni pencere görüntü alanının dışında kalabilir (G10g-3, contract §7m)
    // — `addWindow` store'u SENKRON günceller (`set` içi), bu yüzden hemen
    // arkasından `getState()` ile TAZE odayı okuyup son (yeni eklenen)
    // pencereyi görüntüye getiriyoruz. Yalnız BURADA, ekleme anında —
    // seçim değişikliğinin genel bir yan etkisi değil (geri al vb. tetiklemez).
    const state = useMeasurementStore.getState();
    const freshRoom = state.rooms.find((room) => room.id === state.selectedRoomId);
    const newWindow = freshRoom?.windows[freshRoom.windows.length - 1];
    if (newWindow !== undefined) viewport.revealWindow(withBoxUnits(newWindow, boxWidth), wrapSize.width, wrapSize.height);
  }, [addWindowSignal]);

  // Otomatik "Sığdır" (Tasarım Uyumu K3/U2): yalnız bir oda için BİR kez —
  // ölçü ekranı açıldığında ya da seçili oda değiştiğinde, odanın pencereleri
  // varsa. İlk geçerli ölçü SON ölçü değil (cihazda ölçüldü: 820 → 755, sağ panel
  // pencere seçiliyken sonradan yerleşiyor), bu yüzden ölçü AUTO_FIT_SETTLE_MS
  // boyunca değişmeyene dek beklenir; her yeni ölçü zamanlayıcıyı sıfırlar.
  // Çalıştıktan sonra oda "işlenmiş" sayılır (`shouldAutoFit` false): pencere
  // seçimi, geri al, ölçü girişi, taşıma, zoom ve panel aç/kapa bir daha
  // tetiklemez. Penceresiz oda da işlenmiş sayılır: sonradan "Pencere Ekle" ile
  // gelen pencereyi `revealWindow` ele alır, ezilmez.
  const selectedRoomId = selectedRoom?.id ?? null;
  const fittedRoomIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!shouldAutoFit({ fittedRoomId: fittedRoomIdRef.current, roomId: selectedRoomId, viewWidth: wrapSize.width, viewHeight: wrapSize.height })) {
      return;
    }
    const timer = setTimeout(() => {
      fittedRoomIdRef.current = selectedRoomId;
      if (positionedWindows.length > 0) viewport.fit(wrapSize.width, wrapSize.height);
    }, AUTO_FIT_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [selectedRoomId, wrapSize.width, wrapSize.height]);

  // Yan panel kayarken ölçü her karede değişir; tuval yalnız durulunca yeniden çizilir.
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    },
    []
  );

  if (!selectedRoom) return null;

  function handleWrapLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    // İlk "Sığdır" yapılana kadar beklenmez: o, son ölçüyü kendi süresiyle bekler.
    if (fittedRoomIdRef.current !== selectedRoomId) commitLayout(width, height);
    else settleTimerRef.current = setTimeout(() => commitLayout(width, height), LAYOUT_SETTLE_MS);
  }

  function commitLayout(width: number, height: number) {
    setWrapSize({ width, height });
    // Görüntü alanının SAYFA kökeni her düzen değişiminde (panel açılıp
    // kapanınca da — G10e) yeniden ölçülür; jest ayrımı bunu senkron okuyor
    // (G10g-1c, contract §7m "1c").
    wrapRef.current?.measureInWindow((x, y) => {
      viewOriginRef.current = { x, y };
    });
  }

  return (
    <View
      ref={wrapRef}
      className="flex-1 overflow-hidden bg-surface"
      onLayout={handleWrapLayout}
      // Jest yakalayıcı TÜM GÖRÜNTÜ ALANINA bağlı, pencereleri saran içerik
      // kapsayıcısına değil (G10f, kök neden düzeltmesi — contract §7m:
      // eskiden boş alana dokunup sürüklemek hiçbir şey yapmıyordu, çünkü
      // `panHandlers` içerideki `Animated.View`deydi ve içerik kapsayıcı
      // kadar dardı). `onStartShouldSetPanResponder` her zaman `false`
      // döndüğü için altındaki `Pressable`lar (ölçü kutuları, zoom kutusu,
      // pencere seçimi) taplarını normal alıyor — bkz. `useCanvasViewport`.
      {...viewport.panHandlers}
    >
      {/* Kılavuz ızgarası — tuvalle birlikte hareket eder ve ölçeklenir
          (G10j-2, contract §7m — §7k'nin "sabit ızgara" kararını ezer). */}
      <CanvasGrid
        width={wrapSize.width === 0 ? 0 : rowWidth}
        height={wrapSize.height}
        getViewport={viewport.getViewport}
        subscribeViewport={viewport.subscribeViewport}
      />

      {/* Kaydırma/zoom dönüşüm katmanı. */}
      <Animated.View
        style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' }, viewport.animatedStyle]}
      >
        {selectedRoom.windows.map((win) => {
          const isDragging = win.id === viewport.draggingWindowId;
          return (
            <Animated.View
              key={win.id}
              style={[
                {
                  position: 'absolute',
                  left: paddingPx.left + win.canvasPosition.x * boxWidth,
                  top: paddingPx.top + win.canvasPosition.y * boxWidth,
                  // Seçili pencere diğerlerinin ÜSTÜNDE çizilir (G10f,
                  // contract §7m) — çakışan pencerelerde okunaklı kalsın.
                  zIndex: win.id === selectedWindowId ? 1 : 0,
                },
                isDragging ? viewport.dragOffsetStyle : null,
              ]}
            >
              <WindowFrame
                win={win}
                boxWidth={boxWidth}
                selected={win.id === selectedWindowId}
                onSelectWindow={() => {
                  // Tuvale dokunma açık oda adı düzenlemesini kapatır
                  // (G10l-2, contract §7m: "kapatan olaylar ... tuvale
                  // dokunma"). `commitEditingRoomName` tek çıkış noktası —
                  // hangi satırın düzenlemede olduğunu bilmemize gerek yok.
                  commitEditingRoomName();
                  selectWindow(win.id);
                }}
                editingField={activeField?.windowId === win.id ? activeField.target : null}
                onOpenNote={(target) => {
                  // Tuvale dokunma açık oda adı düzenlemesini kapatır (G10l-2).
                  commitEditingRoomName();
                  selectWindow(win.id);
                  openNote(win.id, target);
                }}
                onPressLayers={(layerIds) => {
                  // Gövde dokunuşu (Teslim J7): her durumda pencere seçilir; perde varsa hızlı menü açılır.
                  // Salt okunur (kilitli) siparişte menü açılmaz, yalnız pencere seçilir.
                  commitEditingRoomName();
                  selectWindow(win.id);
                  if (layerIds.length > 0 && !readOnly) setQuickTarget({ windowId: win.id, layerIds });
                }}
                onSelectField={(target, rect) => {
                  // Salt okunur (kilitli sipariş): ölçü kutusu tuş takımı açmaz, yalnız pencere seçilir (L2).
                  if (readOnly) {
                    commitEditingRoomName();
                    selectWindow(win.id);
                    return;
                  }
                  let label: string;
                  let currentValue: Measurement;
                  if (target.kind === 'width') {
                    const segment = win.widthSegments.find((candidate) => candidate.id === target.segmentId);
                    // Bulunamazsa alan açılmaz — sessiz yanlış veri yerine
                    // hiçbir şey yapmamak doğrusu.
                    if (segment === undefined) return;
                    label = segmentLabel(segment);
                    currentValue = segment.width;
                  } else {
                    label = target.side === 'left' ? 'Sol Yükseklik' : 'Sağ Yükseklik';
                    currentValue = target.side === 'left' ? win.leftHeight : win.rightHeight;
                  }
                  // Tuş takımı açma da kapatan olaylardan biri (G10l-2,
                  // contract §7m: "kapatan olaylar ... tuş takımı açma").
                  commitEditingRoomName();
                  selectWindow(win.id);
                  setActiveField({ windowId: win.id, target, rect, label, currentValue });
                }}
              />
            </Animated.View>
          );
        })}
      </Animated.View>

      <ZoomControls
        onZoomIn={() => viewport.zoomIn(wrapSize.width, wrapSize.height)}
        onZoomOut={() => viewport.zoomOut(wrapSize.width, wrapSize.height)}
        onFit={() => viewport.fit(wrapSize.width, wrapSize.height)}
      />

      {quickTarget !== null && selectedRoom.windows.some((candidate) => candidate.id === quickTarget.windowId) && (
        <ProductQuickModal
          key={`${quickTarget.windowId}-${quickTarget.layerIds.join('-')}`}
          win={selectedRoom.windows.find((candidate) => candidate.id === quickTarget.windowId)!}
          layerIds={quickTarget.layerIds}
          roomName={selectedRoom.name}
          onClose={() => setQuickTarget(null)}
        />
      )}

      {activeField && (
        <NumericKeypad
          key={`${activeField.windowId}-${fieldKey(activeField.target)}`}
          fieldLabel={activeField.label}
          currentValue={activeField.currentValue}
          fieldRect={activeField.rect}
          onSubmit={(value) => {
            const { windowId, target } = activeField;
            if (target.kind === 'width') setSegmentWidth(windowId, target.segmentId, value);
            else setWindowHeight(windowId, target.side, value);
          }}
          onClose={() => setActiveField(null)}
        />
      )}
    </View>
  );
}
