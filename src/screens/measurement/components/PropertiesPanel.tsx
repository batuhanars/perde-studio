import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { ProductPicker } from './ProductPicker';
import { ProductsSection } from './ProductsSection';
import { PropertiesPanelHeader } from './PropertiesPanelHeader';
import { WidthSegmentsSection } from './WidthSegmentsSection';

/**
 * Sağ özellik paneli (F0-3, F0-8, F0-9 — contract §7e/§7g/§7i).
 * "Genişlik Parçaları" ve "Perdeler" bölümlerini gösteriyor. Yükseklikler
 * panelde değil tuvalde düzenlenir ve gösterilir (Ölçü Modeli v2 §3d).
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
  const setSegmentKind = useMeasurementStore((state) => state.setSegmentKind);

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
          onAddSegment={(kind) => addSegment(selectedWindow.id, kind)}
          onToggleSegmentKind={(segmentId, kind) => setSegmentKind(selectedWindow.id, segmentId, kind)}
          onRemoveSegment={(segmentId) => removeSegment(selectedWindow.id, segmentId)}
          onMoveSegmentUp={(segmentId) => moveSegmentUp(selectedWindow.id, segmentId)}
          onMoveSegmentDown={(segmentId) => moveSegmentDown(selectedWindow.id, segmentId)}
        />

        <ProductsSection
          win={selectedWindow}
          onOpenPicker={() => setPickerOpen(true)}
          onRemoveLayer={(layerId) => removeProductLayer(selectedWindow.id, layerId)}
        />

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
