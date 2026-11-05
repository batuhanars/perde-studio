import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import type { Rect } from '../../../components/shared/keypadPosition';
import { isMechanicalLayer, optionsLabel, productLayerLabels, productSizeChips } from '../../../domain/product';
import type { Measurement } from '../../../domain/types';
import { useMeasurementStore } from '../../../store/measurementStore';
import { withBottomInset } from '../../../theme/layout';
import { initialSegmentsOpen, nextSegmentsOpen } from './panelSections';
import { GlassPicker } from './GlassPicker';
import { ProductPicker } from './ProductPicker';
import { ProductsSection } from './ProductsSection';
import { RustikAttachmentsPicker } from './RustikAttachmentsPicker';
import { PricingModal } from './PricingModal';
import { ProductOptionsModal } from './ProductOptionsModal';
import { PropertiesPanelHeader } from './PropertiesPanelHeader';
import { WidthSegmentsSection } from './WidthSegmentsSection';

/** Kaydırma içeriğinin tasarım alt boşluğu (eski `pb-3`); sistem gezinme çubuğu payı `withBottomInset` ile eklenir (Sipariş Akışı §12a). */
const BASE_BOTTOM_PADDING = 12;

/**
 * Sağ özellik paneli (F0-3, F0-8, F0-9 — contract §7e/§7g/§7i).
 * "Genişlik Parçaları" ve "Perdeler" bölümlerini gösteriyor. Yükseklikler
 * panelde değil tuvalde düzenlenir ve gösterilir (Ölçü Modeli v2 §3d).
 *
 * Bölümlerin (Genişlik Parçaları, Perdeler) açık/kapalı durumu pencere başına,
 * yalnız arayüzde tutulur (§3c-2): store'a ve geri al geçmişine girmez.
 * Parça listesinin başlangıç değeri pencere panelde İLK gösterildiğinde bir
 * kez belirlenir (`initialSegmentsOpen`). Parça sayısı eşiği yukarı geçerse
 * ve elle seçim yoksa liste bir kez kapanır (`nextSegmentsOpen`, Tur F2).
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
  const addGuneslik = useMeasurementStore((state) => state.addGuneslik);
  const addWallpaper = useMeasurementStore((state) => state.addWallpaper);
  const addRustik = useMeasurementStore((state) => state.addRustik);
  const setRustikAttachments = useMeasurementStore((state) => state.setRustikAttachments);
  const addFon = useMeasurementStore((state) => state.addFon);
  const addFonPair = useMeasurementStore((state) => state.addFonPair);
  const addMechanical = useMeasurementStore((state) => state.addMechanical);
  const addMechanicalToEmptyGlasses = useMeasurementStore((state) => state.addMechanicalToEmptyGlasses);
  const addLayerComponent = useMeasurementStore((state) => state.addLayerComponent);
  const setMechanicalSegment = useMeasurementStore((state) => state.setMechanicalSegment);
  const setProductSize = useMeasurementStore((state) => state.setProductSize);
  const openNote = useMeasurementStore((state) => state.openNote);
  const commitEditingRoomName = useMeasurementStore((state) => state.commitEditingRoomName);
  const removeProductLayer = useMeasurementStore((state) => state.removeProductLayer);
  const setSegmentKind = useMeasurementStore((state) => state.setSegmentKind);

  const insetBottom = useSafeAreaInsets().bottom;
  const [pickerOpen, setPickerOpen] = useState(false);
  // "Kumaş ve Fiyat" penceresi (§5e): hangi katman; geçici UI durumu.
  const [pricingLayerId, setPricingLayerId] = useState<string | null>(null);
  // "Seçenekler" penceresi (L5): hangi katman; geçici UI durumu.
  const [optionsLayerId, setOptionsLayerId] = useState<string | null>(null);
  // Rustiğin "Perdeler" penceresi (H2/5): hangi rustik; geçici UI durumu.
  const [attachmentsLayerId, setAttachmentsLayerId] = useState<string | null>(null);
  // "Camı Değiştir" penceresi (§3i-E2): hangi pencerenin hangi mekaniği; geçici UI durumu.
  const [glassPickerFor, setGlassPickerFor] = useState<{ windowId: string; layerId: string } | null>(null);
  // Panelden açılan ürün ölçüsü tuş takımı (§3g-2/1): tuvaldeki pencere/parça
  // ölçülerinin tuş takımından ayrı, yalnız bu component'e ait geçici UI durumu.
  const [productField, setProductField] = useState<{
    windowId: string;
    layerId: string;
    axis: 'width' | 'height';
    rect: Rect;
    label: string;
    currentValue: Measurement;
  } | null>(null);
  // Kullanıcının açıkça yaptığı seçimler (state) ve kendiliğinden belirlenen
  // parça listesi açıklığı + son görülen parça sayısı (ref, pencere başına).
  const [sectionChoices, setSectionChoices] = useState<Record<string, { segments?: boolean; products?: boolean }>>({});
  const autoSegmentsRef = useRef<Record<string, { count: number; open: boolean }>>({});
  // Yeni ürün eklenince liste başına kaydırma (B-e): ekleme sayımı pencere başına, ilk görülüşte kaydırma yok.
  const scrollRef = useRef<ScrollView>(null);
  const productsTopRef = useRef(0);
  const layerCountsRef = useRef<Record<string, number>>({});

  const selectedWindow = selectedRoom?.windows.find((win) => win.id === selectedWindowId) ?? null;

  const selectedLayerCount = selectedWindow?.productLayers.length ?? 0;
  useEffect(() => {
    if (selectedWindowId === null) return;
    const previous = layerCountsRef.current[selectedWindowId];
    layerCountsRef.current[selectedWindowId] = selectedLayerCount;
    if (previous !== undefined && selectedLayerCount > previous) {
      scrollRef.current?.scrollTo({ y: Math.max(productsTopRef.current - 8, 0), animated: false });
    }
  }, [selectedWindowId, selectedLayerCount]);

  if (!selectedWindow) return null;

  const windowId = selectedWindow.id;
  const segmentCount = selectedWindow.widthSegments.length;
  const auto = autoSegmentsRef.current[windowId];
  if (auto === undefined) {
    autoSegmentsRef.current[windowId] = { count: segmentCount, open: initialSegmentsOpen(segmentCount) };
  } else if (auto.count !== segmentCount) {
    const manual = sectionChoices[windowId]?.segments !== undefined;
    autoSegmentsRef.current[windowId] = { count: segmentCount, open: nextSegmentsOpen(auto.count, segmentCount, manual, auto.open) };
  }
  const glassPickerIndex =
    glassPickerFor?.windowId === windowId
      ? selectedWindow.productLayers.findIndex((layer) => layer.id === glassPickerFor.layerId)
      : -1;
  const glassPickerCandidate = glassPickerIndex === -1 ? null : selectedWindow.productLayers[glassPickerIndex];
  const glassPickerLayer = glassPickerCandidate && isMechanicalLayer(glassPickerCandidate) ? glassPickerCandidate : null;
  const glassPickerLabel = glassPickerIndex === -1 ? '' : productLayerLabels(selectedWindow.productLayers)[glassPickerIndex];
  const optionsIndex = selectedWindow.productLayers.findIndex((layer) => layer.id === optionsLayerId);
  const optionsLayerLabel = optionsIndex === -1 ? '' : optionsLabel(selectedWindow.productLayers[optionsIndex], productLayerLabels(selectedWindow.productLayers)[optionsIndex]);
  const pricingIndex = selectedWindow.productLayers.findIndex((layer) => layer.id === pricingLayerId);
  const pricingLayerLabel = pricingIndex === -1 ? '' : productLayerLabels(selectedWindow.productLayers)[pricingIndex];
  const choice = sectionChoices[windowId];
  const segmentsOpen = choice?.segments ?? autoSegmentsRef.current[windowId].open;
  const productsOpen = choice?.products ?? true; // Perdeler her zaman açık başlar

  function toggleSection(section: 'segments' | 'products', currentlyOpen: boolean) {
    setSectionChoices((previous) => ({ ...previous, [windowId]: { ...previous[windowId], [section]: !currentlyOpen } }));
  }

  return (
    <View className="flex-1">
      <PropertiesPanelHeader
        win={selectedWindow}
        onDelete={() => removeWindow(selectedWindow.id)}
        onOpenNote={() => openNote(selectedWindow.id, { kind: 'window' })}
      />

      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-2.5 pl-[30px] pr-3.5 pt-2.5"
        contentContainerStyle={{ paddingBottom: withBottomInset(BASE_BOTTOM_PADDING, insetBottom) }}
      >
        <WidthSegmentsSection
          win={selectedWindow}
          open={segmentsOpen}
          onToggleOpen={() => toggleSection('segments', segmentsOpen)}
          onAddSegment={(kind) => addSegment(selectedWindow.id, kind)}
          onToggleSegmentKind={(segmentId, kind) => setSegmentKind(selectedWindow.id, segmentId, kind)}
          onOpenSegmentNote={(segmentId) => openNote(selectedWindow.id, { kind: 'segment', segmentId })}
          onRemoveSegment={(segmentId) => removeSegment(selectedWindow.id, segmentId)}
          onMoveSegmentUp={(segmentId) => moveSegmentUp(selectedWindow.id, segmentId)}
          onMoveSegmentDown={(segmentId) => moveSegmentDown(selectedWindow.id, segmentId)}
        />

        <View onLayout={(event) => (productsTopRef.current = event.nativeEvent.layout.y)}>
        <ProductsSection
          win={selectedWindow}
          open={productsOpen}
          onToggleOpen={() => toggleSection('products', productsOpen)}
          onOpenPicker={() => setPickerOpen(true)}
          editingProductField={
            productField?.windowId === selectedWindow.id ? { layerId: productField.layerId, axis: productField.axis } : null
          }
          onSelectProductSize={(layerId, axis, rect) => {
            const index = selectedWindow.productLayers.findIndex((candidate) => candidate.id === layerId);
            const layer = selectedWindow.productLayers[index];
            if (layer === undefined) return;
            const chips = productSizeChips(layer, selectedWindow);
            // Tuş takımı açma açık oda adı düzenlemesini kapatır (G10l-2).
            commitEditingRoomName();
            setProductField({
              windowId: selectedWindow.id,
              layerId,
              axis,
              rect,
              label: `${productLayerLabels(selectedWindow.productLayers)[index]} · ${axis === 'width' ? 'Genişlik' : 'Yükseklik'}`,
              // Tuş takımı geçerli değerle açılır (tülde pencereden gelen ön değer dahil, B-c; rustikte ön değer yok, H3).
              currentValue: axis === 'width' ? chips.width.value : (chips.height?.value ?? null),
            });
          }}
          onOpenProductNote={(layerId) => openNote(selectedWindow.id, { kind: 'product', layerId })}
          onChangeGlass={(layerId) => setGlassPickerFor({ windowId: selectedWindow.id, layerId })}
          onRemoveLayer={(layerId) => removeProductLayer(selectedWindow.id, layerId)}
          onOpenPricing={setPricingLayerId}
          onEditAttachments={setAttachmentsLayerId}
          onOpenOptions={setOptionsLayerId}
        />
        </View>

        <PricingModal
          win={selectedWindow}
          layerId={pricingLayerId}
          layerLabel={pricingLayerLabel}
          roomName={selectedRoom?.name ?? ''}
          onClose={() => setPricingLayerId(null)}
        />

        <ProductOptionsModal
          win={selectedWindow}
          layerId={optionsLayerId}
          layerLabel={optionsLayerLabel}
          onClose={() => setOptionsLayerId(null)}
        />

        <RustikAttachmentsPicker
          rustikId={attachmentsLayerId}
          layers={selectedWindow.productLayers}
          onConfirm={(ids) => {
            if (attachmentsLayerId !== null) setRustikAttachments(selectedWindow.id, attachmentsLayerId, ids);
            setAttachmentsLayerId(null);
          }}
          onClose={() => setAttachmentsLayerId(null)}
        />

        <ProductPicker
          visible={pickerOpen}
          win={selectedWindow}
          onClose={() => setPickerOpen(false)}
          onAddTul={() => addTul(selectedWindow.id)}
          onAddGuneslik={() => addGuneslik(selectedWindow.id)}
          onAddWallpaper={() => addWallpaper(selectedWindow.id)}
          onAddRustik={(ids) => addRustik(selectedWindow.id, ids)}
          onAddFon={(side) => addFon(selectedWindow.id, side)}
          onAddFonPair={(segmentId) => addFonPair(selectedWindow.id, segmentId)}
          onAddMechanical={(type) => addMechanical(selectedWindow.id, type)}
          onAddMechanicalToEmptyGlasses={(type) => addMechanicalToEmptyGlasses(selectedWindow.id, type)}
          onAddComponent={(layerId, component, detail, pick) => addLayerComponent(selectedWindow.id, layerId, component, detail, pick)}
        />

        {glassPickerLayer !== null && glassPickerFor !== null && (
          <GlassPicker
            visible
            layerLabel={glassPickerLabel}
            segments={selectedWindow.widthSegments}
            selectedSegmentId={glassPickerLayer.segmentId}
            onSelect={(segmentId) => {
              setMechanicalSegment(glassPickerFor.windowId, glassPickerFor.layerId, segmentId);
              setGlassPickerFor(null);
            }}
            onClose={() => setGlassPickerFor(null)}
          />
        )}
      </ScrollView>

      {productField && (
        <NumericKeypad
          key={`${productField.windowId}-${productField.layerId}-${productField.axis}`}
          fieldLabel={productField.label}
          currentValue={productField.currentValue}
          fieldRect={productField.rect}
          onSubmit={(value) => setProductSize(productField.windowId, productField.layerId, productField.axis, value)}
          onClose={() => setProductField(null)}
        />
      )}
    </View>
  );
}
