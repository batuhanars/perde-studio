import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT } from '../../theme/layout';
import { CanvasContent } from './components/CanvasContent';
import { CanvasHeader } from './components/CanvasHeader';
import { MissingSummary } from './components/MissingSummary';
import { PropertiesPanel } from './components/PropertiesPanel';
import { RoomList } from './components/RoomList';
import { RoomTitle } from './components/RoomTitle';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı. Sadece compose eder, domain state tutmaz
 * (domain verisi `measurementStore`'da).
 *
 * Üç parçalı düzen (contract §3): sol oda listesi · orta tuval · sağ özellik
 * paneli. Sol ve sağ bölge genişliği `onLayout` ile ölçülen kapsayıcı
 * genişliğinden oranla hesaplanır; bu yüzden dar ekranda sabit piksel çökmesi
 * olmaz.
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
/** Üst şeridin yüksekliği (tasarım satır 33: `height:68px`). */
const TOP_BAR_HEIGHT = 68;

export function MeasurementScreen() {
  const [containerWidth, setContainerWidth] = useState(0);
  const [focusRoomId, setFocusRoomId] = useState<string | null>(null);
  // Şablon seçicinin durumu: başlık şeridi açar, tuval içeriği gösterir.
  const [pickerOpen, setPickerOpen] = useState(false);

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
        {/* Üst şerit: solda düzenlenebilir oda adı, sağda "N ölçü eksik"
            özeti (F0-11). Özet burada duruyor çünkü isterler "ekran üstünde"
            diyor ve Faz 0'da ekranın üstü bu şerit (contract §7c: tasarımın
            üst barı Faz 0'da yok).

            Yükseklik tasarımın üst barından (`Perde Olcu Ekrani.dc.html`
            satır 33: `height:68px`). Daha önce `TOUCH.buttonMin` (52)
            kullanılıyordu; 40 yüksekliğindeki kehribar hap içine sıkışıp
            ekranın üstüne yapışmış görünüyordu (sahibi 2026-09-11'de işaret
            etti). 68, hapın altında ve üstünde 14dp nefes bırakıyor. */}
        <View
          className="flex-row items-center justify-between gap-3 border-b border-line bg-surface px-4"
          style={{ height: TOP_BAR_HEIGHT }}
        >
          <RoomTitle focusRoomId={focusRoomId} onFocused={() => setFocusRoomId(null)} />
          <MissingSummary />
        </View>
        <CanvasHeader onAddWindow={() => setPickerOpen(true)} />
        <CanvasContent pickerOpen={pickerOpen} onClosePicker={() => setPickerOpen(false)} />
      </View>

      {/* Sağ özellik paneli: genişlik parçaları · yükseklikler · perdeler ·
          işaretler (F0-3, F0-4, F0-8, F0-9, F0-11). */}
      <View className="border-l border-line bg-surface" style={{ width: propertiesPanelWidth }}>
        <PropertiesPanel />
      </View>
    </View>
  );
}
