import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT } from '../../theme/layout';
import { CanvasContent } from './components/CanvasContent';
import { CanvasHeader } from './components/CanvasHeader';
import { PanelHandle } from './components/PanelHandle';
import { PropertiesPanel } from './components/PropertiesPanel';
import { RoomList } from './components/RoomList';
import { TopBar } from './components/TopBar';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı. Sadece compose eder, domain state tutmaz
 * (domain verisi `measurementStore`'da).
 *
 * Üç parçalı düzen (contract §3): sol oda listesi · orta tuval · sağ özellik
 * paneli. Sol ve sağ bölge genişliği `onLayout` ile ölçülen kapsayıcı
 * genişliğinden oranla hesaplanır; bu yüzden dar ekranda sabit piksel çökmesi
 * olmaz.
 *
 * **Üst bar üç parçalı satırın DIŞINDA, en üstte** (G10d, contract §7m):
 * tasarımda sol paneli de kapsayan tam genişlikte bir şerit, üç parçalı
 * düzenin üstünde duruyor — bu yüzden `TopBar` `flex-row`un içine değil,
 * dikey bir kapsayıcıda onun üstüne konuyor.
 *
 * `focusRoomId`: "Oda Ekle" ile sol listedeki ilgili satırın adı arasındaki
 * bağı burada kuruyoruz (contract §7b: ekleme sonrası isim alanı otomatik
 * odaklanır). Bu yalnız geçici UI durumu — domain store'a girmez (contract
 * §1) — bu yüzden `RoomList` içindeki `RoomRow` bunu `MeasurementScreen`
 * üzerinden alıyor. Oda adı artık satırın kendi içinde düzenlendiği için
 * (G10d, §7b'yi ezer — `RoomTitle.tsx` kalktı) kalemden gelen "Adı Değiştir"
 * için ayrı bir yönlendirme gerekmiyor: `RoomRow` odayı seçip kendi
 * düzenleyicisini doğrudan açıyor.
 *
 * **Sol/sağ panel açılıp kapanır** (G10e, contract §7m). `roomListOpen` /
 * `propertiesPanelOpen` salt UI durumu — RAM'de, geçmişe girmez, ikisi de
 * varsayılan açık. Kapalıyken panelin genişliği 0'a iner; tuval kalan alanı
 * doldurur ama **pencere kutusunun boyu değişmez** — `LAYOUT.windowBox`
 * G10a'dan beri satırın ölçülen genişliğine değil `useWindowDimensions()`e
 * oranlı (bkz. `CanvasContent`), bu yüzden panel açma/kapama onu hiç
 * etkilemiyor; ayrıca bir şey yapmaya gerek yok.
 */
export function MeasurementScreen() {
  const [containerWidth, setContainerWidth] = useState(0);
  const [focusRoomId, setFocusRoomId] = useState<string | null>(null);
  // Şablon seçicinin durumu: başlık şeridi açar, tuval içeriği gösterir.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [roomListOpen, setRoomListOpen] = useState(true);
  const [propertiesPanelOpen, setPropertiesPanelOpen] = useState(true);

  const addRoom = useMeasurementStore((state) => state.addRoom);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  function addRoomAndFocus() {
    const id = addRoom();
    setFocusRoomId(id);
  }

  const roomListWidth = roomListOpen ? clampWidth(containerWidth, LAYOUT.roomList) : 0;
  const propertiesPanelWidth = propertiesPanelOpen ? clampWidth(containerWidth, LAYOUT.propertiesPanel) : 0;

  return (
    <View className="flex-1 bg-page">
      <TopBar />

      <View className="flex-1 flex-row" onLayout={handleLayout}>
        <View style={{ width: roomListWidth, overflow: 'hidden' }}>
          <RoomList
            onAddRoom={addRoomAndFocus}
            focusRoomId={focusRoomId}
            onFocusHandled={() => setFocusRoomId(null)}
          />
        </View>

        <View className="flex-1 bg-canvas">
          <CanvasHeader
            onAddWindow={() => setPickerOpen(true)}
            roomListOpen={roomListOpen}
            propertiesPanelOpen={propertiesPanelOpen}
          />
          <CanvasContent pickerOpen={pickerOpen} onClosePicker={() => setPickerOpen(false)} />
        </View>

        {/* Sağ özellik paneli: genişlik parçaları · yükseklikler · perdeler ·
            işaretler (F0-3, F0-4, F0-8, F0-9, F0-11). */}
        <View
          className="border-l border-line bg-surface"
          style={{ width: propertiesPanelWidth, overflow: 'hidden' }}
        >
          <PropertiesPanel />
        </View>

        <PanelHandle
          side="left"
          open={roomListOpen}
          edgeX={roomListWidth}
          onPress={() => setRoomListOpen((open) => !open)}
        />
        <PanelHandle
          side="right"
          open={propertiesPanelOpen}
          edgeX={containerWidth - propertiesPanelWidth}
          onPress={() => setPropertiesPanelOpen((open) => !open)}
        />
      </View>
    </View>
  );
}
