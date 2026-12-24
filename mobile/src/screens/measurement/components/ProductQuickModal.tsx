import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { formatMeasurement } from '@shared/domain/measurement';
import { optionsLabel, optionsOwner, productLayerLabels, productSizeChips, sizeEntryLayer } from '@shared/domain/product';
import { hasOptions, optionsSummary } from '@shared/domain/productOptions';
import { backQuickStep, initialQuickStep, nextSizeAxis, otherLayerIds, type QuickStep } from '@shared/domain/productQuickSteps';
import type { Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { clampWidth, LAYOUT, OPTIONS_MODAL_STACK_BELOW, QUICK_PREVIEW_HEIGHT_RATIO, TOUCH } from '../../../theme/layout';
import { LayerPreviewCanvas } from './LayerPreviewCanvas';
import { MeasurementChip } from './MeasurementChip';
import { PricingModal } from './PricingModal';
import { ProductOptionsModal } from './ProductOptionsModal';
import { pricingRowModel } from './pricingRowModel';

interface ProductQuickModalProps {
  win: Window;
  /** Dokunulan noktadaki perdeler, üstten alta (`layersAtPoint`). Boş değil. */
  layerIds: readonly string[];
  roomName: string;
  onClose: () => void;
}

type Axis = 'width' | 'height';

/**
 * Tuvalde bir perdeye dokununca açılan hızlı menü (Teslim J7, D7g): noktadaki en üstteki
 * perdenin `menu`'sü doğrudan açılır; başka perde de varsa başlık altında "Diğer perde:"
 * çipleri. Adımlar `menu` → `size` | `pricing` | `options`; durum yerel, store'a yazılmaz. Sağ panel olduğu gibi
 * kalır, bu ikinci yoldur.
 *
 * `pricing` adımında bu kutu çizilmez, mevcut `PricingModal` çizilir (modal içinde
 * modal yok); `onBack` ile menüye döner.
 */
export function ProductQuickModal({ win, layerIds, roomName, onClose }: ProductQuickModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.optionsModal);
  const stacked = boxWidth < OPTIONS_MODAL_STACK_BELOW;
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const setProductSize = useMeasurementStore((state) => state.setProductSize);

  const [step, setStep] = useState<QuickStep | null>(() => initialQuickStep(layerIds));
  // Ölçü adımı: sıradaki tuş takımı ekseni (ölçülüp açılmayı bekleyen) ve açık tuş takımı.
  const [pendingAxis, setPendingAxis] = useState<Axis | null>(null);
  const [keypad, setKeypad] = useState<{ axis: Axis; rect: Rect } | null>(null);
  const [sizeReady, setSizeReady] = useState(false);
  const widthChipRef = useRef<View>(null);
  const heightChipRef = useRef<View>(null);

  const layers = win.productLayers;
  const activeLayerId = step !== null ? step.layerId : null;
  const activeIndex = activeLayerId === null ? -1 : layers.findIndex((layer) => layer.id === activeLayerId);
  const activeLayer = activeIndex === -1 ? null : layers[activeIndex];
  const labels = productLayerLabels(layers);
  // Çiftte ölçü ilk bölmede girilir (Revize AM/6): ikinci bölmeden açılsa da ölçü adımı ilk bölmeyi düzenler.
  const sizeLayer = activeLayer === null ? null : sizeEntryLayer(layers, activeLayer);

  // Perde bu arada silindiyse (geri al vb.) menü kendiliğinden kapanır.
  useEffect(() => {
    if (step === null || activeLayer === null) onClose();
  }, [step, activeLayer]);

  // Ölçü adımı açılınca Genişlik tuş takımı açılır (düzen oturunca çipin yeri ölçülür).
  useEffect(() => {
    if (step?.kind === 'size') setPendingAxis('width');
    else {
      setPendingAxis(null);
      setKeypad(null);
      setSizeReady(false);
    }
  }, [step?.kind]);

  useEffect(() => {
    if (pendingAxis === null || !sizeReady) return;
    const node = pendingAxis === 'width' ? widthChipRef.current : heightChipRef.current;
    if (node === null) return;
    const axis = pendingAxis;
    node.measureInWindow((x, y, width, height) => {
      setKeypad({ axis, rect: { x, y, width, height } });
      setPendingAxis(null);
    });
  }, [pendingAxis, sizeReady]);

  if (step === null || activeLayer === null) return null;

  if (step.kind === 'pricing') {
    return (
      <PricingModal
        win={win}
        layerId={activeLayer.id}
        layerLabel={labels[activeIndex]}
        roomName={roomName}
        onClose={onClose}
        onBack={() => setStep({ kind: 'menu', layerId: activeLayer.id })}
      />
    );
  }

  if (step.kind === 'options') {
    // Tül storda stor bölmesine dokunulsa da tek ayar başlangıç bölmesindedir (Revize AE).
    const target = optionsOwner(layers, activeLayer);
    return (
      <ProductOptionsModal
        win={win}
        layerId={target.id}
        layerLabel={optionsLabel(target, labels[layers.indexOf(target)])}
        onClose={onClose}
        onBack={() => setStep({ kind: 'menu', layerId: activeLayer.id })}
      />
    );
  }

  const back = backQuickStep(step);
  const title = labels[activeIndex];
  // Noktada başka perde de varsa (menü adımında) geçiş çipleri; yoksa satır çizilmez.
  const otherIds = step.kind === 'menu' ? otherLayerIds(layerIds, activeLayer.id) : [];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={back !== null ? () => setStep(back) : onClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '90%' }}>
          <View className="flex-row items-center gap-3 border-b border-line bg-white p-5">
            <AppText variant="title" numberOfLines={2} className="flex-1 font-sans-bold text-[22px]">
              {title}
            </AppText>
            {back !== null && (
              <Pressable
                onPress={() => setStep(back)}
                accessibilityLabel="Geri"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
              </Pressable>
            )}
            <Pressable
              onPress={onClose}
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          {otherIds.length > 0 && (
            <View className="flex-row flex-wrap items-center gap-2 border-b border-line-soft bg-white px-5 py-3">
              <AppText variant="subtitle" className="text-[15px]">
                Diğer perde:
              </AppText>
              {otherIds.map((id) => {
                const index = layers.findIndex((layer) => layer.id === id);
                if (index === -1) return null;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setStep({ kind: 'menu', layerId: id })}
                    accessibilityLabel={`Diğer perde: ${labels[index]}`}
                    className="justify-center rounded-full border-[1.5px] border-line-soft bg-surface-raised px-4"
                    style={{ minHeight: TOUCH.closeButton }}
                  >
                    <AppText variant="body" className="font-sans-bold text-[16px] text-text">
                      {labels[index]}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          )}

          {step.kind === 'menu' && (() => {
            const chips = productSizeChips(sizeLayer ?? activeLayer, win);
            const sizeText =
              chips.height === null
                ? formatMeasurement(chips.width.value)
                : `${formatMeasurement(chips.width.value)} × ${formatMeasurement(chips.height.value)}`;
            const pricing = pricingRowModel(activeLayer, fabrics, pleatTypes, variants);
            const optionsTarget = optionsOwner(layers, activeLayer);
            const pricingEmpty =
              activeLayer.pricing.fabricId === null && activeLayer.pricing.variantId === null && activeLayer.pricing.unitPrice === null && activeLayer.pricing.quantity === null;
            return (
              <View className={stacked ? '' : 'flex-row'}>
                <View
                  className={stacked ? 'border-b border-line bg-white p-2' : 'border-r border-line bg-white p-2'}
                  style={{ height: screenHeight * QUICK_PREVIEW_HEIGHT_RATIO, width: stacked ? undefined : clampWidth(boxWidth, LAYOUT.quickMenuPreview) }}
                >
                  <LayerPreviewCanvas win={win} layer={activeLayer} />
                </View>
                <View className={stacked ? 'flex-row gap-3 p-5' : 'flex-1 flex-row gap-3 p-5'}>
                <MenuButton
                  icon="straighten"
                  title="Ölçü Gir"
                  lines={[sizeText]}
                  onPress={() => setStep({ kind: 'size', layerId: activeLayer.id })}
                />
                <MenuButton
                  icon="payments"
                  missing={activeLayer.pricing.unitPrice === null}
                  title="Fiyat Gir"
                  lines={pricingEmpty ? ['Girilmedi'] : [pricing.fabricName, pricing.quickCalc].filter((line): line is string => line !== null)}
                  onPress={() => setStep({ kind: 'pricing', layerId: activeLayer.id })}
                />
                {hasOptions(optionsTarget.type) && (
                  <MenuButton
                    icon="tune"
                    title="Seçenekler"
                    lines={[optionsSummary(optionsTarget) ?? 'Seçilmedi']}
                    onPress={() => setStep({ kind: 'options', layerId: activeLayer.id })}
                  />
                )}
                </View>
              </View>
            );
          })()}

          {step.kind === 'size' && sizeLayer !== null && (() => {
            const chips = productSizeChips(sizeLayer, win);
            const tone = sizeLayer.type === 'tul' || sizeLayer.type === 'guneslik' || sizeLayer.type === 'rustik' ? 'neutral' : 'amber';
            const hasHeight = chips.height !== null;
            const label = labels[layers.indexOf(sizeLayer)];
            return (
              <View className="flex-row flex-wrap items-end justify-center gap-6 p-6" onLayout={() => setSizeReady(true)}>
                <SizeField caption={hasHeight ? 'Genişlik' : 'Uzunluk'}>
                  <Pressable
                    ref={widthChipRef}
                    onPress={() => setPendingAxis('width')}
                    accessibilityLabel={hasHeight ? `${label}, genişlik` : `${label}, uzunluk`}
                  >
                    <MeasurementChip
                      value={chips.width.value}
                      fromWindow={chips.width.fromWindow}
                      tone={tone}
                      accent="bottom"
                      numberSize="lg"
                      selected={keypad?.axis === 'width'}
                    />
                  </Pressable>
                </SizeField>
                {chips.height !== null && (
                  <SizeField caption="Yükseklik">
                    <Pressable ref={heightChipRef} onPress={() => setPendingAxis('height')} accessibilityLabel={`${label}, yükseklik`}>
                      <MeasurementChip
                        value={chips.height.value}
                        fromWindow={chips.height.fromWindow}
                        tone={tone}
                        accent="left"
                        numberSize="lg"
                        selected={keypad?.axis === 'height'}
                      />
                    </Pressable>
                  </SizeField>
                )}
              </View>
            );
          })()}
        </View>
      </View>

      {keypad !== null && step.kind === 'size' && sizeLayer !== null && (
        <NumericKeypad
          key={`${sizeLayer.id}-${keypad.axis}`}
          fieldLabel={`${labels[layers.indexOf(sizeLayer)]} · ${keypad.axis === 'width' ? (productSizeChips(sizeLayer, win).height === null ? 'Uzunluk' : 'Genişlik') : 'Yükseklik'}`}
          // Tuş takımı geçerli değerle açılır (tülde pencereden gelen ön değer dahil); panelle aynı.
          currentValue={
            keypad.axis === 'width' ? productSizeChips(sizeLayer, win).width.value : (productSizeChips(sizeLayer, win).height?.value ?? null)
          }
          fieldRect={keypad.rect}
          onSubmit={(value) => setProductSize(win.id, sizeLayer.id, keypad.axis, value)}
          onClose={() => setKeypad(null)}
          onDone={() => {
            // Tamam: Genişlik -> Yükseklik -> menü. Tamam'sız kapanış (arka perde) `size` adımında kalır.
            const next = nextSizeAxis(keypad.axis, productSizeChips(sizeLayer, win).height !== null);
            if (next === null) setStep({ kind: 'menu', layerId: step.layerId });
            else setPendingAxis(next);
          }}
        />
      )}
    </Modal>
  );
}

interface MenuButtonProps {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  lines: string[];
  /** Birim fiyat girilmemiş (miktar ölçüden dolsa da): kart eksik ölçü renginde görünür. */
  missing?: boolean;
  onPress: () => void;
}

function MenuButton({ icon, title, lines, missing = false, onPress }: MenuButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={title}
      className={missing ? 'justify-center gap-0.5 rounded-xl border-[1.5px] border-eksik-border bg-eksik-bg px-4 py-3' : 'justify-center gap-0.5 rounded-xl border-[1.5px] border-line-soft bg-white px-4 py-3'}
      style={{ minHeight: TOUCH.productType, minWidth: 140, flexGrow: 1, flexBasis: 0 }}
    >
      <MaterialIcons name={icon} size={26} className={missing ? 'text-eksik-text' : 'text-primary'} />
      <AppText variant="body" className="pt-1.5 font-sans-bold text-[20px] text-text">
        {title}
      </AppText>
      {lines.map((line, index) => (
        <AppText key={index} variant="subtitle" className={missing ? 'font-sans-semibold text-[15px] text-eksik-text' : 'text-[15px]'} numberOfLines={3}>
          {line}
        </AppText>
      ))}
    </Pressable>
  );
}

function SizeField({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <View className="items-center gap-1.5">
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        {caption}
      </AppText>
      {children}
    </View>
  );
}
