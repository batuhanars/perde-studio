import { useState } from 'react';
import { Animated, type LayoutChangeEvent, useWindowDimensions, View } from 'react-native';

import { heightPointLabel } from '../../../domain/heightPoint';
import { segmentLabel } from '../../../domain/measurement';
import type { Measurement, TemplateType } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_PADDING, clampWidth, LAYOUT } from '../../../theme/layout';
import { useCanvasViewport } from '../hooks/useCanvasViewport';
import { CanvasGrid } from './CanvasGrid';
import type { Rect } from './keypadPosition';
import { NumericKeypad } from './NumericKeypad';
import { TemplatePicker } from './TemplatePicker';
import { type MeasurementAxis, WindowFrame } from './WindowFrame';
import { ZoomControls } from './ZoomControls';

/**
 * Şu an tuş takımıyla düzenlenen ölçü alanı (G4, contract §7f).
 * `rect`, kutunun `measureInWindow` ile ölçülen ekran dikdörtgeni — tuş
 * takımının konumu buradan hesaplanır (elle eşleştirilmez).
 *
 * Alan hem parçanın GENİŞLİĞİ hem de o parçanın YÜKSEKLİĞİ olabilir (F0-3,
 * F0-4); ikisi de aynı `segmentId`ye bağlı olduğu için ayırt eden `axis`.
 * Tuş takımı, biçimlendirme ve `?` davranışı iki eksende birebir aynı —
 * tek fark değerin nereye yazıldığı.
 */
interface ActiveField {
  windowId: string;
  segmentId: string;
  axis: MeasurementAxis;
  rect: Rect;
  label: string;
  currentValue: Measurement;
}

/**
 * Orta tuval alanının içeriği: "Pencere Ekle" tetikleyicisi, şablon seçici,
 * seçili odanın pencerelerinin **ölçekli render**i (F0-5, F0-6, F0-10 —
 * contract §7e), genişlik girişi için sayısal tuş takımı (F0-7 — contract
 * §7f) ve pencere seçimi (F0-3, G5a — contract §7g: sağ panel hangi
 * pencereyi göstereceğini buradan öğrenir, `selectedWindowId` store'da).
 *
 * Şablon seçicinin açık/kapalı durumu ve düzenlenmekte olan alan
 * (`activeField`) yalnız bu component'e ait geçici UI durumu; başka hiçbir
 * component bunu bilmesi gerekmediği için `MeasurementScreen`'e
 * taşınmıyor (contract §1: domain dışı state ekranın üstüne taşınmaz,
 * yalnız gerektiği yerde tutulur). Pencere seçimi ise sağ panelle
 * paylaşılan gerçek bir seçim durumu olduğu için store'da tutuluyor —
 * `selectedRoomId`ile aynı mantık.
 */
interface CanvasContentProps {
  /** Başlık şeridindeki "Pencere Ekle" şablon seçiciyi açar; durum burada tutulur. */
  pickerOpen: boolean;
  onClosePicker: () => void;
}

export function CanvasContent({ pickerOpen, onClosePicker }: CanvasContentProps) {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);
  const setSegmentWidth = useMeasurementStore((state) => state.setSegmentWidth);
  const setSegmentHeight = useMeasurementStore((state) => state.setSegmentHeight);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const selectWindow = useMeasurementStore((state) => state.selectWindow);

  const [activeField, setActiveField] = useState<ActiveField | null>(null);
  const [wrapSize, setWrapSize] = useState({ width: 0, height: 0 });
  const [contentSize, setContentSize] = useState({ width: 0, height: 0 });
  const viewport = useCanvasViewport();
  const { width: screenWidth } = useWindowDimensions();

  if (!selectedRoom) return null;

  function handleTemplateSelect(type: TemplateType) {
    addWindow(type);
  }

  function handleContentLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setContentSize({ width, height });
  }

  function handleWrapLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setWrapSize({ width, height });
  }

  // Taban EKRAN genişliği, orta sütunun ölçülen genişliği (`wrapSize.width`)
  // DEĞİL (G10a, contract §7m — PM cihaz taramasında bulundu). `LAYOUT.windowBox`
  // oranı tasarımın TÜM ekran genişliğinden çıkarıldı (bkz. `layout.ts`); orta
  // sütuna uygulanınca sol+sağ panel payı iki kez düşülmüş oluyordu — 1280dp
  // tablette ham değer 215'e inip `min` 270'e kırpılıyordu, doğrusu ~365dp
  // (1280 × 390/1366 ≈ 365, `min`/`max` [270, 510] aralığında sorunsuz kalıyor).
  // Yan etki istenen: paneller kapanınca (G10e) pencere boyu değişmez, yalnız
  // tuvalde yer açılır.
  const boxWidth = clampWidth(screenWidth, LAYOUT.windowBox);

  return (
    <View className="flex-1 overflow-hidden bg-surface" onLayout={handleWrapLayout}>
      {/* Kılavuz ızgarası — görüntü alanına sabit, içerikle birlikte
          zoom'lanmaz (tasarımda da kabın background-image'ı). */}
      <CanvasGrid width={wrapSize.width} height={wrapSize.height} />

      {/* Kaydırma/zoom katmanı. `panHandlers` yalnız EŞİĞİ AŞAN hareketi
          yakalar; dokunma alttaki ölçü kutularına geçer (F0-10). */}
      <Animated.View
        {...viewport.panHandlers}
        style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' }, viewport.animatedStyle]}
      >
        <View
          onLayout={handleContentLayout}
          className="flex-row flex-wrap items-center justify-center"
          style={{
            width: wrapSize.width,
            minHeight: wrapSize.height,
            paddingTop: wrapSize.height * CANVAS_PADDING.top,
            paddingRight: wrapSize.width * CANVAS_PADDING.right,
            paddingBottom: wrapSize.height * CANVAS_PADDING.bottom,
            paddingLeft: wrapSize.width * CANVAS_PADDING.left,
            gap: wrapSize.width * CANVAS_PADDING.gap,
          }}
        >
          {selectedRoom.windows.map((win) => (
            <WindowFrame
              key={win.id}
              win={win}
              boxWidth={boxWidth}
              selected={win.id === selectedWindowId}
              onSelectWindow={() => selectWindow(win.id)}
              editingField={
                activeField?.windowId === win.id
                  ? { segmentId: activeField.segmentId, axis: activeField.axis }
                  : null
              }
              onSelectField={(segmentId, axis, rect) => {
                const index = win.widthSegments.findIndex((segment) => segment.id === segmentId);
                if (index === -1) return;
                const segment = win.widthSegments[index];
                // Yükseklik noktası parçaya `segmentId` ile bağlı ve store her
                // parça için birini garanti ediyor (`reconcileHeightPoints`);
                // yine de bulunamazsa alan açılmaz — sessiz yanlış veri yerine
                // hiçbir şey yapmamak doğrusu.
                const heightPoint = win.heightPoints.find((point) => point.segmentId === segmentId);
                if (axis === 'height' && heightPoint === undefined) return;
                selectWindow(win.id);
                setActiveField({
                  windowId: win.id,
                  segmentId,
                  axis,
                  rect,
                  label: axis === 'width' ? segmentLabel(segment, index) : heightPointLabel(index),
                  currentValue: axis === 'width' ? segment.width : (heightPoint?.height ?? null),
                });
              }}
            />
          ))}
        </View>
      </Animated.View>

      <ZoomControls
        onZoomIn={() => viewport.zoomIn(wrapSize.width, wrapSize.height)}
        onZoomOut={() => viewport.zoomOut(wrapSize.width, wrapSize.height)}
        onFit={() => viewport.fit(wrapSize.width, wrapSize.height, contentSize.width, contentSize.height)}
      />

      <TemplatePicker visible={pickerOpen} onClose={onClosePicker} onSelect={handleTemplateSelect} />

      {activeField && (
        <NumericKeypad
          key={`${activeField.windowId}-${activeField.segmentId}-${activeField.axis}`}
          fieldLabel={activeField.label}
          currentValue={activeField.currentValue}
          fieldRect={activeField.rect}
          onSubmit={(value) =>
            activeField.axis === 'width'
              ? setSegmentWidth(activeField.windowId, activeField.segmentId, value)
              : setSegmentHeight(activeField.windowId, activeField.segmentId, value)
          }
          onClose={() => setActiveField(null)}
        />
      )}
    </View>
  );
}
