import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT } from '../../theme/layout';
import { CanvasContent } from './components/CanvasContent';
import { PropertiesPanel } from './components/PropertiesPanel';
import { RoomList } from './components/RoomList';
import { RoomTitle } from './components/RoomTitle';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı. Sadece compose eder, domain state tutmaz
 * (domain verisi `measurementStore`'da).
 *
 * Üç parçalı düzen (contract §3): sol oda listesi · orta tuval · sağ özellik
 * paneli. G1'de orta ve sağ bölge boş yer tutucu — G3 ve G6 dolduracak. Sol ve
 * sağ bölge genişliği `onLayout` ile ölçülen kapsayıcı genişliğinden oranla
 * hesaplanır; bu yüzden dar ekranda sabit piksel çökmesi olmaz.
 *
 * `focusRoomId`: "Oda Ekle" ile orta bölgedeki isim başlığı arasındaki bağı
 * burada kuruyoruz (contract §7b: ekleme sonrası isim alanı otomatik
 * odaklanır). Bu yalnız geçici UI durumu — domain store'a girmez (contract
 * §1) — bu yüzden `RoomList` ile `RoomTitle` birbirini tanımadan,
 * `MeasurementScreen` üzerinden haberleşiyor.
 *
 * Aynı mekanizma, oda satırındaki kalem ikonundan gelen "Adı Değiştir" için
 * de kullanılıyor (contract §7b-2) — yeni bir düzenleme yolu açmak yerine
 * odayı seçip aynı `focusRoomId` sinyalini veriyoruz.
 */
export function MeasurementScreen() {
  const [containerWidth, setContainerWidth] = useState(0);
  const [focusRoomId, setFocusRoomId] = useState<string | null>(null);

  const addRoom = useMeasurementStore((state) => state.addRoom);
  const selectRoom = useMeasurementStore((state) => state.selectRoom);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  function addRoomAndFocus() {
    const id = addRoom();
    setFocusRoomId(id);
  }

  /** Oda satırındaki kalemden "Adı Değiştir" — odayı seçer, aynı odaklanma sinyalini verir. */
  function selectAndFocusForRename(id: string) {
    selectRoom(id);
    setFocusRoomId(id);
  }

  const roomListWidth = clampWidth(containerWidth, LAYOUT.roomList);
  const propertiesPanelWidth = clampWidth(containerWidth, LAYOUT.propertiesPanel);

  return (
    <View className="flex-1 flex-row bg-page" onLayout={handleLayout}>
      <View style={{ width: roomListWidth }}>
        <RoomList onAddRoom={addRoomAndFocus} onRename={selectAndFocusForRename} />
      </View>

      <View className="flex-1 bg-canvas">
        <RoomTitle focusRoomId={focusRoomId} onFocused={() => setFocusRoomId(null)} />
        <CanvasContent />
        {/* Ölçekli render + ölçü katmanı — G3'ün işi. */}
      </View>

      {/* Sağ özellik paneli — G5a'da "Genişlik Parçaları" bölümü geldi;
          G5b/G6/G7'de yükseklik/ürün katmanı/işaret bölümleri eklenecek. */}
      <View className="border-l border-line bg-surface" style={{ width: propertiesPanelWidth }}>
        <PropertiesPanel />
      </View>
    </View>
  );
}
