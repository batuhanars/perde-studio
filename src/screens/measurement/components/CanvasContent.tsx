import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { TemplateType } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CANVAS_PADDING, clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { TemplatePicker } from './TemplatePicker';
import { WindowFrame } from './WindowFrame';

/** Hangi pencerenin hangi parçası şu an görsel olarak seçili (contract §7e: yalnız görsel seçim, G4'te düzenlemeye bağlanacak). */
interface SelectedSegment {
  windowId: string;
  segmentId: string;
}

/**
 * Orta tuval alanının içeriği: "Pencere Ekle" tetikleyicisi, şablon seçici
 * ve seçili odanın pencerelerinin **ölçekli render**i (F0-5, F0-6, F0-10 —
 * contract §7e).
 *
 * Şablon seçicinin açık/kapalı durumu ve seçili parça yalnız bu component'e
 * ait geçici UI durumu; başka hiçbir component bunu bilmesi gerekmediği
 * için `MeasurementScreen`'e taşınmıyor (contract §1: domain dışı state
 * ekranın üstüne taşınmaz, yalnız gerektiği yerde tutulur).
 */
export function CanvasContent() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const addWindow = useMeasurementStore((state) => state.addWindow);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedSegment, setSelectedSegment] = useState<SelectedSegment | null>(null);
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
            selectedSegmentId={selectedSegment?.windowId === win.id ? selectedSegment.segmentId : null}
            onSelectSegment={(segmentId) => setSelectedSegment({ windowId: win.id, segmentId })}
          />
        ))}
      </View>

      <TemplatePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleTemplateSelect}
      />
    </View>
  );
}
