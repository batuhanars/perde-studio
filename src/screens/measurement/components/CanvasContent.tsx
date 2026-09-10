import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { Measurement, TemplateType } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_PADDING, clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import type { Rect } from './keypadPosition';
import { NumericKeypad } from './NumericKeypad';
import { TemplatePicker } from './TemplatePicker';
import { WindowFrame } from './WindowFrame';

/**
 * Şu an tuş takımıyla düzenlenen genişlik parçası (G4, contract §7f).
 * `rect`, çipin `measureInWindow` ile ölçülen ekran dikdörtgeni — tuş
 * takımının konumu buradan hesaplanır (elle eşleştirilmez).
 */
interface ActiveField {
  windowId: string;
  segmentId: string;
  rect: Rect;
  label: string;
  currentValue: Measurement;
}

/**
 * Orta tuval alanının içeriği: "Pencere Ekle" tetikleyicisi, şablon seçici,
 * seçili odanın pencerelerinin **ölçekli render**i (F0-5, F0-6, F0-10 —
 * contract §7e) ve genişlik girişi için sayısal tuş takımı (F0-7 —
 * contract §7f).
 *
 * Şablon seçicinin açık/kapalı durumu ve düzenlenmekte olan alan
 * (`activeField`) yalnız bu component'e ait geçici UI durumu; başka hiçbir
 * component bunu bilmesi gerekmediği için `MeasurementScreen`'e
 * taşınmıyor (contract §1: domain dışı state ekranın üstüne taşınmaz,
 * yalnız gerektiği yerde tutulur).
 */
export function CanvasContent() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);
  const setSegmentWidth = useMeasurementStore((state) => state.setSegmentWidth);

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
            selectedSegmentId={activeField?.windowId === win.id ? activeField.segmentId : null}
            onSelectSegment={(segmentId, rect) => {
              const index = win.widthSegments.findIndex((segment) => segment.id === segmentId);
              const segment = win.widthSegments[index];
              setActiveField({
                windowId: win.id,
                segmentId,
                rect,
                label: segment.name ?? `Parça ${index + 1}`,
                currentValue: segment.width,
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
          key={`${activeField.windowId}-${activeField.segmentId}`}
          fieldLabel={activeField.label}
          currentValue={activeField.currentValue}
          fieldRect={activeField.rect}
          onSubmit={(value) => setSegmentWidth(activeField.windowId, activeField.segmentId, value)}
          onClose={() => setActiveField(null)}
        />
      )}
    </View>
  );
}
