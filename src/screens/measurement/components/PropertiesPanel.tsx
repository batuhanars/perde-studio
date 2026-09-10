import { ScrollView } from 'react-native';

import { useMeasurementStore } from '../../../store/measurementStore';
import { WidthSegmentsSection } from './WidthSegmentsSection';

/**
 * Sağ özellik paneli (F0-3, G5a, contract §7g). Şimdilik yalnız "Genişlik
 * Parçaları" bölümünü gösteriyor — "Yükseklikler" (G5b), "Perdeler" (G6),
 * "İşaretler" (G7) sonraki turların işi; aynı kaydırılabilir içerik alanına
 * eklenecekler.
 *
 * Seçili pencere yoksa (henüz hiç pencere seçilmemiş ya da odada pencere
 * yok) boş kalır — G3/G4'teki "seçili X yoksa null döner" kuralıyla aynı.
 */
export function PropertiesPanel() {
  const selectedRoom = useMeasurementStore((state) => state.rooms.find((room) => room.id === state.selectedRoomId) ?? null);
  const selectedWindowId = useMeasurementStore((state) => state.selectedWindowId);
  const addSegment = useMeasurementStore((state) => state.addSegment);
  const removeSegment = useMeasurementStore((state) => state.removeSegment);
  const moveSegmentUp = useMeasurementStore((state) => state.moveSegmentUp);
  const moveSegmentDown = useMeasurementStore((state) => state.moveSegmentDown);

  const selectedWindow = selectedRoom?.windows.find((win) => win.id === selectedWindowId) ?? null;

  if (!selectedWindow) return null;

  return (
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
    </ScrollView>
  );
}
