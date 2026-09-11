import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { heightPointLabel } from '../../../domain/heightPoint';
import { segmentLabel } from '../../../domain/measurement';
import type { Measurement, TemplateType } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_PADDING, clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import type { Rect } from './keypadPosition';
import { NumericKeypad } from './NumericKeypad';
import { TemplatePicker } from './TemplatePicker';
import { type MeasurementAxis, WindowFrame } from './WindowFrame';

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
export function CanvasContent() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);
  const setSegmentWidth = useMeasurementStore((state) => state.setSegmentWidth);
  const setSegmentHeight = useMeasurementStore((state) => state.setSegmentHeight);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const selectWindow = useMeasurementStore((state) => state.selectWindow);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeField, setActiveField] = useState<ActiveField | null>(null);
  const [wrapSize, setWrapSize] = useState({ width: 0, height: 0 });

  if (!selectedRoom) return null;

  function handleTemplateSelect(type: TemplateType) {
    addWindow(type);
  }

  function handleWrapLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setWrapSize({ width, height });
  }

  const boxWidth = clampWidth(wrapSize.width, LAYOUT.windowBox);

  return (
    <View className="flex-1 gap-3 p-4">
      <Pressable
        onPress={() => setPickerOpen(true)}
        className="flex-row items-center justify-center gap-2 self-start rounded-md bg-primary px-4"
        style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
      >
        <MaterialIcons name="add" size={20} className="text-white" />
        <AppText variant="body" className="font-sans-semibold text-white">
          Pencere Ekle
        </AppText>
      </Pressable>

      <View
        className="flex-1 flex-row flex-wrap items-center justify-center"
        onLayout={handleWrapLayout}
        style={{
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

      <TemplatePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleTemplateSelect}
      />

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
