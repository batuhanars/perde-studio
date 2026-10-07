import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { initialSegmentsOpen } from './panelSections';
import { ProductPicker } from './ProductPicker';
import { ProductsSection } from './ProductsSection';
import { PropertiesPanelHeader } from './PropertiesPanelHeader';
import { WidthSegmentsSection } from './WidthSegmentsSection';

/**
 * Sağ özellik paneli (F0-3, F0-8, F0-9 — contract §7e/§7g/§7i).
 * "Genişlik Parçaları" ve "Perdeler" bölümlerini gösteriyor. Yükseklikler
 * panelde değil tuvalde düzenlenir ve gösterilir (Ölçü Modeli v2 §3d).
 *
 * Bölümlerin (Genişlik Parçaları, Perdeler) açık/kapalı durumu pencere başına,
 * yalnız arayüzde tutulur (§3c-2): store'a ve geri al geçmişine girmez.
 * Parça listesinin başlangıç değeri pencere panelde İLK gösterildiğinde bir
 * kez belirlenir (`initialSegmentsOpen`); sonradan parça sayısı değişse de
 * kendiliğinden kapanmaz.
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
  const addTul = useMeasurementStore((state) => state.addTul);
  const addFon = useMeasurementStore((state) => state.addFon);
  const addMechanical = useMeasurementStore((state) => state.addMechanical);
  const toggleRustik = useMeasurementStore((state) => state.toggleRustik);
  const removeProductLayer = useMeasurementStore((state) => state.removeProductLayer);
  const setSegmentKind = useMeasurementStore((state) => state.setSegmentKind);

  const [pickerOpen, setPickerOpen] = useState(false);
  // Kullanıcının açıkça yaptığı seçimler (state) ve ilk gösterimde sabitlenen
  // başlangıç değerleri (ref): başlangıç bir kez yazılır, yeniden hesaplanmaz.
  const [sectionChoices, setSectionChoices] = useState<Record<string, { segments?: boolean; products?: boolean }>>({});
  const initialSegmentsOpenRef = useRef<Record<string, boolean>>({});

  const selectedWindow = selectedRoom?.windows.find((win) => win.id === selectedWindowId) ?? null;

  if (!selectedWindow) return null;

  if (initialSegmentsOpenRef.current[selectedWindow.id] === undefined) {
    initialSegmentsOpenRef.current[selectedWindow.id] = initialSegmentsOpen(selectedWindow.widthSegments.length);
  }
  const windowId = selectedWindow.id;
  const choice = sectionChoices[windowId];
  const segmentsOpen = choice?.segments ?? initialSegmentsOpenRef.current[windowId];
  const productsOpen = choice?.products ?? true; // Perdeler her zaman açık başlar

  function toggleSection(section: 'segments' | 'products', currentlyOpen: boolean) {
    setSectionChoices((previous) => ({ ...previous, [windowId]: { ...previous[windowId], [section]: !currentlyOpen } }));
  }

  return (
    <View className="flex-1">
      <PropertiesPanelHeader win={selectedWindow} onDelete={() => removeWindow(selectedWindow.id)} />

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-2.5 pb-3 pl-[30px] pr-3.5 pt-2.5"
      >
        <WidthSegmentsSection
          win={selectedWindow}
          open={segmentsOpen}
          onToggleOpen={() => toggleSection('segments', segmentsOpen)}
          onAddSegment={(kind) => addSegment(selectedWindow.id, kind)}
          onToggleSegmentKind={(segmentId, kind) => setSegmentKind(selectedWindow.id, segmentId, kind)}
          onRemoveSegment={(segmentId) => removeSegment(selectedWindow.id, segmentId)}
          onMoveSegmentUp={(segmentId) => moveSegmentUp(selectedWindow.id, segmentId)}
          onMoveSegmentDown={(segmentId) => moveSegmentDown(selectedWindow.id, segmentId)}
        />

        <ProductsSection
          win={selectedWindow}
          open={productsOpen}
          onToggleOpen={() => toggleSection('products', productsOpen)}
          onOpenPicker={() => setPickerOpen(true)}
          onToggleRustik={(layerId) => toggleRustik(selectedWindow.id, layerId)}
          onRemoveLayer={(layerId) => removeProductLayer(selectedWindow.id, layerId)}
        />

        <ProductPicker
          visible={pickerOpen}
          win={selectedWindow}
          onClose={() => setPickerOpen(false)}
          onAddTul={() => addTul(selectedWindow.id)}
          onAddFon={(side) => addFon(selectedWindow.id, side)}
          onAddMechanical={(type) => addMechanical(selectedWindow.id, type)}
        />
      </ScrollView>
    </View>
  );
}
