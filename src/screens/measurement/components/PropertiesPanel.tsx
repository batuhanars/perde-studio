import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { HeightPointsSection } from './HeightPointsSection';
import { MarksSection } from './MarksSection';
import { ProductPicker } from './ProductPicker';
import { ProductsSection } from './ProductsSection';
import { PropertiesPanelHeader } from './PropertiesPanelHeader';
import { WidthSegmentsSection } from './WidthSegmentsSection';

/**
 * Sağ özellik paneli (F0-3, F0-4, F0-8, F0-9, F0-11 —
 * contract §7e/§7g/§7i/§7j).
 * "Genişlik Parçaları", "Yükseklikler", "Perdeler" ve "İşaretler"
 * bölümlerini gösteriyor — Faz 0'ın panel tarafı burada tamamlanıyor.
 *
 * "Perde Ekle" penceresinin açık/kapalı durumu yalnız bu component'e ait
 * geçici UI durumu — domain'e yazılmaz (contract §1).
 *
 * Seçili pencere yoksa (henüz hiç pencere seçilmemiş ya da odada pencere
 * yok) boş kalır — G3/G4'teki "seçili X yoksa null döner" kuralıyla aynı.
 */
export function PropertiesPanel() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const removeWindow = useMeasurementStore((state) => state.removeWindow);
  const addSegment = useMeasurementStore((state) => state.addSegment);
  const removeSegment = useMeasurementStore((state) => state.removeSegment);
  const moveSegmentUp = useMeasurementStore((state) => state.moveSegmentUp);
  const moveSegmentDown = useMeasurementStore((state) => state.moveSegmentDown);
  const addProductLayer = useMeasurementStore((state) => state.addProductLayer);
  const removeProductLayer = useMeasurementStore((state) => state.removeProductLayer);
  const toggleMark = useMeasurementStore((state) => state.toggleMark);

  const [pickerOpen, setPickerOpen] = useState(false);

  const selectedWindow = selectedRoom?.windows.find((win) => win.id === selectedWindowId) ?? null;

  if (!selectedWindow) return null;

  return (
    <View className="flex-1">
      <PropertiesPanelHeader win={selectedWindow} onDelete={() => removeWindow(selectedWindow.id)} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-2.5 pb-3 pl-[30px] pr-3.5 pt-2.5"
      >
        <WidthSegmentsSection
          win={selectedWindow}
          onAddSegment={() => addSegment(selectedWindow.id)}
          onRemoveSegment={(segmentId) => removeSegment(selectedWindow.id, segmentId)}
          onMoveSegmentUp={(segmentId) => moveSegmentUp(selectedWindow.id, segmentId)}
          onMoveSegmentDown={(segmentId) => moveSegmentDown(selectedWindow.id, segmentId)}
        />

        <HeightPointsSection win={selectedWindow} />

        <ProductsSection
          win={selectedWindow}
          onOpenPicker={() => setPickerOpen(true)}
          onRemoveLayer={(layerId) => removeProductLayer(selectedWindow.id, layerId)}
        />

        <MarksSection win={selectedWindow} onToggle={(type) => toggleMark(selectedWindow.id, type)} />

        <ProductPicker
          visible={pickerOpen}
          win={selectedWindow}
          onClose={() => setPickerOpen(false)}
          onAdd={(type, position) => addProductLayer(selectedWindow.id, type, position)}
        />
      </ScrollView>
    </View>
  );
}
