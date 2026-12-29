import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { confirmUncancelOrder, confirmUnlockOrder } from '../../components/shared/confirmOrderLock';
import { CancelledStrip } from '../../components/shared/CancelledStrip';
import { EditHoldStrip } from '../../components/shared/EditHoldStrip';
import { LockedStrip } from '../../components/shared/LockedStrip';
import { cancelledLabel, lockedLabel } from '@shared/domain/order';
import { useMeasurementStore } from '../../store/measurementStore';
import { useAccountReadOnly } from '../../store/authStore';
import { useEditHolder } from '../../store/editHoldStore';
import { isSelectedOrderLocked } from '../../store/measurement/roomTree';
import { clampWidth, LAYOUT } from '../../theme/layout';
import { CanvasContent } from './components/CanvasContent';
import { CanvasHeader } from './components/CanvasHeader';
import { NoteSheet } from './components/NoteSheet';
import { EmptyCanvasState } from './components/EmptyCanvasState';
import { PanelHandle } from './components/PanelHandle';
import { PropertiesPanel } from './components/PropertiesPanel';
import { SidePanel } from './components/SidePanel';
import { RoomList } from './components/RoomList';
import { ReadOnlyContext } from './readOnlyContext';
import { TopBar } from './components/TopBar';
import { usePanelSlide } from './hooks/usePanelSlide';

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
 * **`overlayCloseSignal`** (G10k, contract §7m): bir oda satırının ⋮
 * menüsü açılmadan önce açık geçici katmanlar kapanır ("iki geçici katman
 * üst üste binmez"). Satır içi ad düzenlemesi `measurementStore`nin
 * `commitEditingRoomName`i ile kendi kendine kapanıyor (`RoomRow`, G10l-2/
 * G10m-2 — commit VE klavye kapatma aynı tek çıkış noktasından), ama tuş
 * takımı (`NumericKeypad`)
 * tamamen ayrı bir component ağacında (`CanvasContent`) yaşıyor — oraya
 * ulaşmanın tek yolu bu ekran. Sinyal içeriği önemsiz, yalnız DEĞİŞMESİ
 * önemli: her ⋮ basışında artan bir sayaç; `CanvasContent` bunu
 * `useEffect` bağımlılığında izleyip açık `activeField`i kapatıyor.
 *
 * **Sol/sağ panel açılıp kapanır** (G10e, contract §7m). `roomListOpen` /
 * `propertiesPanelOpen` salt UI durumu — RAM'de, geçmişe girmez, ikisi de
 * varsayılan açık. Kapanırken panelin genişliği yumuşakça 0'a iner (`usePanelSlide`); tuval kalan alanı
 * doldurur ama **pencere kutusunun boyu değişmez** — `LAYOUT.windowBox`
 * G10a'dan beri satırın ölçülen genişliğine değil `useWindowDimensions()`e
 * oranlı (bkz. `CanvasContent`), bu yüzden panel açma/kapama onu hiç
 * etkilemiyor; ayrıca bir şey yapmaya gerek yok.
 *
 * **Oda yokken boş ekran** (G10h, contract §7m "G10h", sahibi kararı
 * 2026-09-14). Karar TEK yerde `rooms.length === 0`'dan türüyor — ayrı bir
 * bayrak tutulmuyor. Boşken üç parçalı satırın YERİNE `EmptyCanvasState`
 * render ediliyor (üstüne değil): sol/sağ panel, iki tutamak, tuval başlık
 * şeridi, zoom kutusu, ızgara, "N ölçü eksik" hiç MOUNT OLMUYOR — `TopBar`
 * zaten `selectedRoom === null` iken sağ bloğunu ("N ölçü eksik" hapı)
 * kendiliğinden gizliyor (§7m "G10d"/"G10k"), oda yokken `selectedRoomId` de
 * `null` olduğu için ayrıca bir şey yapmaya gerek yok.
 *
 * **Panel durumu son oda silinince sıfırlanır** (contract: "bir sonraki oda
 * eklendiğinde ikisi yine açık gelir"). Usta panelleri kapatıp bırakmış
 * olabilir; `roomListOpen`/`propertiesPanelOpen` state'i oda sayısı 0'a
 * DÜŞTÜĞÜNDE (1 → 0 geçişi) `true`'ya döner — `previousRoomCountRef` bu
 * geçişi yakalamak için (yalnız state okuyarak "düştü mü" bilinemez, önceki
 * değeri saklamak gerekiyor).
 *
 * **Sipariş bağlamı artık GERÇEK** (Sipariş Akışı Tur 1c-3, contract §8).
 * Geçici köprü (`demoOrderContext.ts`, `useEnsureDemoOrderSelected`) tamamen
 * kalktı — ekran İş Özeti'nden ya da yeni iş açılınca müşteri detayından `router.push`
 * ile açılıyor, seçili sipariş zaten `createOrder`/`selectOrder` tarafından
 * kuruluyor. Seçili sipariş yokken ekran hiç render edilmiyor (`app/
 * measurement.tsx`in `selectedOrder` koruması, contract §8) —
 * bu yüzden burada ayrıca bir "sipariş yoksa aç" savunması yok.
 *
 * **Salt okunur (Sipariş Kilit L2, contract L-e).** Seçili sipariş kilitliyse
 * `readOnly` (`isSelectedOrderLocked`, TEK yerde burada türer) `ReadOnlyContext`
 * ile ağaca bir kez verilir; tuval, oda listesi, panel ve not penceresi buna
 * bakıp ekleme/silme/⋮/geri al düğmelerini gizler, ölçü kutularını ve pencere
 * sürüklemeyi etkisizleştirir. Seçim, Sığdır ve yakınlaştırma serbest. Üstte
 * yeşil `LockedStrip` ("Düzenlemek için aç") ve üst düğme "Sipariş Özeti".
 *
 * **Geri düğmesi** (§5b: iPad'de TEK çıkış yolu) `router.back()`: özetten gelindiyse özete, yeni işte müşteriye döner.
 * **Sağ üst düğme** özete geçer: özet zaten alttaysa ona dönülür, yeni işte ölçünün yerine açılır. Böylece yığın hep
 * "müşteri → özet" kalır, ekranlar üst üste birikmez.
 */
export function MeasurementScreen({ openedFromSummary = false }: { openedFromSummary?: boolean }) {
  const router = useRouter();
  const [containerWidth, setContainerWidth] = useState(0);
  const [focusRoomId, setFocusRoomId] = useState<string | null>(null);
  // "Pencere Ekle" sinyali: başlık şeridi artırır, tuval içeriği pencereyi ekleyip görüntüye getirir.
  const [addWindowSignal, setAddWindowSignal] = useState(0);
  const [roomListOpen, setRoomListOpen] = useState(true);
  const [propertiesPanelOpen, setPropertiesPanelOpen] = useState(true);
  // G10k: bir oda satırının ⋮ menüsü açılmadan önce artırılır; `CanvasContent`
  // bunu izleyip açık tuş takımını kapatıyor (bkz. dosya JSDoc'u).
  const [overlayCloseSignal, setOverlayCloseSignal] = useState(0);

  const addRoom = useMeasurementStore((state) => state.addRoom);
  const roomCount = useMeasurementStore((state) => state.rooms.length);
  const selectedOrderId = useMeasurementStore((state) => state.selectedOrderId);
  const orderLocked = useMeasurementStore(isSelectedOrderLocked);
  // Kilitli sipariş ya da salt okunur hesap (W5b): ikisi de aynı salt okunur görünümü açar; şerit ve kilit açma yalnız kilitte.
  const accountReadOnly = useAccountReadOnly();
  // Web D1: sipariş başka istemcide düzenleniyorsa da aynı salt okunur görünüm (store koruması `isEditBlocked` ile ayrıca var).
  const editBlocked = useEditHolder(selectedOrderId) !== null;
  const readOnly = orderLocked || accountReadOnly || editBlocked;
  const lockedText = useMeasurementStore((state) => {
    const order = state.orders.find((candidate) => candidate.id === state.selectedOrderId);
    return order === undefined ? null : lockedLabel(order);
  });
  // Teslim Revize BE: iptal sipariş (kilitli de olsa) iptal şeridi gösterir; `orderLocked` iptali de kapsar (tam salt okunur).
  const cancelledOrderRef = useMeasurementStore((state) => state.orders.find((candidate) => candidate.id === state.selectedOrderId));
  const cancelledText = cancelledOrderRef === undefined ? null : cancelledLabel(cancelledOrderRef);
  const isEmpty = roomCount === 0;

  const previousRoomCountRef = useRef(roomCount);
  useEffect(() => {
    if (previousRoomCountRef.current > 0 && roomCount === 0) {
      setRoomListOpen(true);
      setPropertiesPanelOpen(true);
    }
    previousRoomCountRef.current = roomCount;
  }, [roomCount]);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  function addRoomAndFocus() {
    const id = addRoom();
    setFocusRoomId(id);
  }

  function requestCloseOverlays() {
    setOverlayCloseSignal((signal) => signal + 1);
  }

  const roomListWidth = clampWidth(containerWidth, LAYOUT.roomList);
  const propertiesPanelWidth = clampWidth(containerWidth, LAYOUT.propertiesPanel);
  const roomListSlide = usePanelSlide(roomListOpen);
  const propertiesPanelSlide = usePanelSlide(propertiesPanelOpen);

  return (
    <ReadOnlyContext.Provider value={readOnly}>
      <View className="flex-1 bg-page">
        <TopBar
          onBack={() => router.back()}
          onComplete={() => {
            // Satır içi oda adı düzenlemesi açıksa özete geçmeden kaydedilir.
            useMeasurementStore.getState().commitEditingRoomName();
            if (selectedOrderId === null) return;
            if (openedFromSummary && router.canGoBack()) router.back();
            else router.replace(`/orders/${selectedOrderId}/summary`);
          }}
        />

        {selectedOrderId !== null && <EditHoldStrip orderId={selectedOrderId} />}

        {cancelledText !== null && cancelledOrderRef !== undefined && (
          <CancelledStrip label={cancelledText} onUncancel={accountReadOnly ? undefined : () => confirmUncancelOrder(cancelledOrderRef)} />
        )}

        {cancelledText === null && orderLocked && lockedText !== null && selectedOrderId !== null && (
          <LockedStrip label={lockedText} onUnlock={accountReadOnly ? undefined : () => confirmUnlockOrder(selectedOrderId)} />
        )}

        {isEmpty ? (
          <EmptyCanvasState
            buttonWidth={clampWidth(containerWidth, LAYOUT.roomList)}
            onLayout={handleLayout}
            onAddRoom={addRoomAndFocus}
          />
        ) : (
          <View className="flex-1 flex-row" onLayout={handleLayout}>
            {/* Genişlik ölçülünce kurulur: ilk "Sığdır" panellerin gerçek genişliğiyle hesaplanır. */}
            {containerWidth > 0 && (
              <>
                <SidePanel side="left" open={roomListOpen} width={roomListWidth} slide={roomListSlide}>
                  <RoomList
                    onAddRoom={addRoomAndFocus}
                    focusRoomId={focusRoomId}
                    onFocusHandled={() => setFocusRoomId(null)}
                    onRequestCloseOverlays={requestCloseOverlays}
                  />
                </SidePanel>

                <View className="flex-1 bg-canvas">
                  <CanvasHeader
                    onAddWindow={() => setAddWindowSignal((signal) => signal + 1)}
                    roomListSlide={roomListSlide}
                    propertiesPanelSlide={propertiesPanelSlide}
                  />
                  <CanvasContent
                    addWindowSignal={addWindowSignal}
                    rowWidth={containerWidth}
                    baseWidth={containerWidth - roomListWidth - propertiesPanelWidth}
                    closeKeypadSignal={overlayCloseSignal}
                  />
                </View>

                {/* Sağ özellik paneli: genişlik parçaları · perdeler (F0-3, F0-8, F0-9). */}
                <SidePanel side="right" open={propertiesPanelOpen} width={propertiesPanelWidth} slide={propertiesPanelSlide}>
                  <View className="flex-1 border-l border-line bg-surface">
                    <PropertiesPanel />
                  </View>
                </SidePanel>

                <PanelHandle
                  side="left"
                  open={roomListOpen}
                  panelWidth={roomListWidth}
                  slide={roomListSlide}
                  onPress={() => setRoomListOpen((open) => !open)}
                />
                <PanelHandle
                  side="right"
                  open={propertiesPanelOpen}
                  panelWidth={propertiesPanelWidth}
                  slide={propertiesPanelSlide}
                  onPress={() => setPropertiesPanelOpen((open) => !open)}
                />
              </>
            )}
          </View>
        )}

        {/* Not penceresi (§3h): tek yerde, `editingNote` durumundan açılır. */}
        <NoteSheet />
      </View>
    </ReadOnlyContext.Provider>
  );
}
