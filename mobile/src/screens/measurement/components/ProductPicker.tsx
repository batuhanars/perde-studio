import { type ReactNode, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import {
  componentUnavailableHint,
  LAYER_COMPONENTS,
  layerComponentLabel,
  type ComponentDetail,
  type ComponentPick,
  type LayerComponent,
} from '@shared/domain/layerComponents';
import { bulkSwitchState, fonChoices, isProductTypeDisabled } from '@shared/domain/productPicker';
import { fonChoiceSample, type ProductSample } from '@shared/drawing/productSample';
import { PRODUCT_GROUPS, PRODUCT_TYPES } from '@shared/domain/productTypes';
import type { CurtainSide, MechanicalProductType, ProductType, Window } from '@shared/domain/types';
import { clampWidth, LAYOUT, productCardColumns, productCardDrawingHeight, TOUCH } from '../../../theme/layout';
import { isMechanicalType } from '@shared/drawing/mechanicalRows';
import { COMPONENT_STEP_TITLES, ComponentAddFlow, type ComponentFlowStep } from './ComponentAddFlow';
import { ProductSampleCanvas } from './LayerPreviewCanvas';
import { RustikAttachmentsContent } from './RustikAttachmentsContent';
import { ToggleSwitch } from './ToggleSwitch';

interface ProductPickerProps {
  visible: boolean;
  win: Window;
  onClose: () => void;
  onAddTul: () => void;
  onAddGuneslik: () => void;
  /** Duvar kağıdı (Teslim Revize L2): parçaya bağlı değil, pencere başına sınır yok. */
  onAddWallpaper: () => void;
  /** "Rustik · Perdeler" adımından (H2/4): seçilen tül/fon idleriyle tek eylem. */
  onAddRustik: (attachedLayerIds: string[]) => void;
  onAddFon: (side: CurtainSide) => void;
  /** "Sol + Sağ" (Teslim G2) ya da bir iç duvarda "Orta" (M6): iki fon tek eylemle. */
  onAddFonPair: (segmentId?: string) => void;
  onAddMechanical: (type: MechanicalProductType) => void;
  /** "Boş camların hepsine" açıkken (§3j/3): o türden mekaniği olmayan her cama birer mekanik. */
  onAddMechanicalToEmptyGlasses: (type: MechanicalProductType) => void;
  /** Bileşen grubu (Teslim Revize AH): perde, detay ve katalog seçimiyle tek eylem. */
  onAddComponent: (layerId: string, component: LayerComponent, detail: ComponentDetail, pick: ComponentPick | null) => void;
}

/**
 * "Ürün Ekle" penceresi (Ölçü Modeli v2 §3f, Teslim Revize L2). Üç grup başlıklı:
 * Kumaş (Tül, Fon, Güneşlik) · Mekanik (Stor, Dikey Stor, Zebra, Tül Stor, Jaluzi, Plise, Katlama) ·
 * Diğer (Rustik, Duvar Kağıdı); gruplar `PRODUCT_TYPES`ten gelir. Konum seçimi YOK (ürün parçaya bağlı değil).
 *
 * | Seçim | Davranış |
 * |---|---|
 * | Tül | Pencere başına sınır yok, her seferinde eklenir (B-b). |
 * | Rustik | Önce "Rustik · Perdeler": penceredeki tül/fonlardan çoklu seçim; seçim zorunlu değil, Ekle hep etkin, rustik hep açık (Teslim J3). |
 * | Güneşlik | Pencere başına sınır yok, doğrudan eklenir (Fiyat contract F8). |
 * | Fon | Önce Sol / Sağ / Sol + Sağ, iç duvar varsa Orta (birden çoksa Orta 1, Orta 2 ...) sorulur; hepsi her zaman etkin (M6). |
 * | Duvar kağıdı | Pencere başına sınır yok, doğrudan eklenir (L2). |
 * | Mekanikler | Doğrudan sona eklenir; Tül Stor iki bölmeli (tül + stor) çift doğar (L3). |
 * | Bileşen | Dördüncü grup (Teslim Revize AH): Toplama, Motor, Redüktör, Bordür, Saçak, Bulyon, Kurdele, Jumbo Kasa, Zıgıl; `ComponentAddFlow`. Hedefi yoksa pasif; "Boş camların hepsine" anahtarı etkilemez. |
 *
 * Pasiflik yalnız arayüzün kolaylığı: kural store'da da korunuyor (rustikte başka rustikteki perde
 * düşer; iç duvar olmayan "Orta" yok sayılır). Ekleme sonrası
 * pencere kapanır; tasarımın kumaş/miktar/fiyat adımları Faz 0 dışı.
 */
export function ProductPicker({
  visible,
  win,
  onClose,
  onAddTul,
  onAddGuneslik,
  onAddWallpaper,
  onAddRustik,
  onAddFon,
  onAddFonPair,
  onAddMechanical,
  onAddMechanicalToEmptyGlasses,
  onAddComponent,
}: ProductPickerProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.optionsModal);
  const columns = productCardColumns(pickerWidth);
  const drawingHeight = productCardDrawingHeight(screenHeight);
  const [choosingFonSide, setChoosingFonSide] = useState(false);
  const [choosingRustik, setChoosingRustik] = useState(false);
  const [allEmptyGlasses, setAllEmptyGlasses] = useState(false);
  const [component, setComponent] = useState<LayerComponent | null>(null);
  const [componentStep, setComponentStep] = useState<ComponentFlowStep>('layer');

  // Anahtar yalnız 2+ camda görünür (§3j/3); hiçbir tür için boş cam yoksa pasif. Kural shared'da (Web D4a2).
  const { show: showBulkSwitch, available: bulkAvailable, on: bulkOn } = bulkSwitchState(win, allEmptyGlasses);

  function handleClose() {
    setChoosingFonSide(false); // her açılış temiz başlasın
    setChoosingRustik(false);
    setAllEmptyGlasses(false);
    setComponent(null);
    onClose();
  }

  const isDisabled = (type: ProductType) => isProductTypeDisabled(win, type, bulkOn);

  function handleTypePress(type: ProductType) {
    if (isDisabled(type)) return;
    if (type === 'fon') {
      setChoosingFonSide(true);
      return;
    }
    if (type === 'rustik') {
      setChoosingRustik(true);
      return;
    }
    if (type === 'tul') onAddTul();
    else if (type === 'guneslik') onAddGuneslik(); // pencere başına sınır yok (F8)
    else if (type === 'duvar_kagidi') onAddWallpaper();
    else if (!isMechanicalType(type)) return;
    else if (bulkOn) onAddMechanicalToEmptyGlasses(type);
    else onAddMechanical(type);
    handleClose();
  }

  function handleSidePress(side: CurtainSide) {
    onAddFon(side);
    handleClose();
  }

  function handlePairPress(segmentId?: string) {
    onAddFonPair(segmentId);
    handleClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: pickerWidth, maxHeight: '90%' }}>
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title" className="font-sans-bold text-[22px]">{choosingFonSide
                ? 'Fon · Taraf'
                : choosingRustik
                  ? 'Rustik · Perdeler'
                  : component !== null
                    ? `${layerComponentLabel(component)} · ${COMPONENT_STEP_TITLES[componentStep]}`
                    : 'Ürün Ekle'}</AppText>
            <Pressable
              onPress={handleClose}
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          {choosingRustik ? (
            <RustikAttachmentsContent
              layers={win.productLayers}
              initialIds={[]}
              confirmLabel="Ekle"
              onConfirm={(ids) => {
                onAddRustik(ids);
                handleClose();
              }}
            />
          ) : component !== null ? (
            <ComponentAddFlow
              layers={win.productLayers}
              component={component}
              onStepChange={setComponentStep}
              onConfirm={(layerId, detail, pick) => {
                onAddComponent(layerId, component, detail, pick);
                handleClose();
              }}
            />
          ) : (
          <ScrollView contentContainerClassName="gap-3 p-5">
            {!choosingFonSide && showBulkSwitch && (
              <Pressable
                onPress={() => bulkAvailable && setAllEmptyGlasses((on) => !on)}
                disabled={!bulkAvailable}
                accessibilityRole="switch"
                accessibilityState={{ checked: bulkOn, disabled: !bulkAvailable }}
                className={bulkAvailable ? 'w-full flex-row items-center justify-between' : 'w-full flex-row items-center justify-between opacity-40'}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className="font-sans-semibold text-[14px] text-text-secondary">
                  Boş camların hepsine
                </AppText>
                <ToggleSwitch on={bulkOn} />
              </Pressable>
            )}
            {choosingFonSide ? (
              <CardGrid columns={columns}>
                {fonChoices(win).map((choice) => (
                  <ProductCard
                    key={choice.label}
                    label={choice.label}
                    sample={fonChoiceSample(choice)}
                    drawingHeight={drawingHeight}
                    disabled={false}
                    onPress={() => (choice.kind === 'side' ? handleSidePress(choice.side) : handlePairPress(choice.segmentId))}
                  />
                ))}
              </CardGrid>
            ) : (
              <>
                {PRODUCT_GROUPS.map(({ group, label }) => (
                  <View key={group} className="gap-2">
                    <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
                      {label}
                    </AppText>
                    <CardGrid columns={columns}>
                      {PRODUCT_TYPES.filter((definition) => definition.group === group).map((definition) => (
                        <ProductCard
                          key={definition.type}
                          label={definition.label}
                          sample={definition.type}
                          drawingHeight={drawingHeight}
                          disabled={isDisabled(definition.type)}
                          onPress={() => handleTypePress(definition.type)}
                        />
                      ))}
                    </CardGrid>
                  </View>
                ))}
                {/* Bileşen: "Aksesuar" Özet'teki sipariş listesi ve katalog sekmesi demek, bu yüzden ayrı ad (Teslim Revize AH). */}
                <View className="gap-2">
                  <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
                    Bileşen
                  </AppText>
                  <View className="flex-row flex-wrap gap-2">
                    {LAYER_COMPONENTS.map((entry) => {
                      const hint = componentUnavailableHint(win.productLayers, entry.component);
                      return (
                        <ComponentButton
                          key={entry.component}
                          label={entry.label}
                          hint={hint}
                          onPress={() => setComponent(entry.component)}
                        />
                      );
                    })}
                  </View>
                </View>
              </>
            )}
          </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** Eşit sütunlu ızgara: son satırdaki kartlar uzamaz. Aralık hücrenin kendi payıdır. */
function CardGrid({ columns, children }: { columns: number; children: ReactNode[] }) {
  return (
    <View className="-m-1.5 flex-row flex-wrap">
      {children.map((child, index) => (
        <View key={index} className="p-1.5" style={{ width: `${100 / columns}%` }}>
          {child}
        </View>
      ))}
    </View>
  );
}

function ProductCard({
  label,
  sample,
  drawingHeight,
  disabled,
  onPress,
}: {
  label: string;
  sample: ProductSample;
  drawingHeight: number;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={`items-center gap-1.5 rounded-xl border-[1.5px] border-line-soft bg-white px-2 py-2.5 ${disabled ? 'opacity-40' : ''}`}
      style={{ minHeight: TOUCH.productType }}
    >
      <ProductSampleCanvas sample={sample} height={drawingHeight} />
      <AppText variant="body" className="text-center font-sans-bold text-[17px] text-text" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Bileşen düğmesi: üründen küçük; pasifken nedeni altında yazar. */
function ComponentButton({ label, hint, onPress }: { label: string; hint: string | null; onPress: () => void }) {
  const disabled = hint !== null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={disabled ? 'items-center justify-center rounded-[10px] bg-line px-4' : 'items-center justify-center rounded-[10px] border border-line-strong bg-white px-4'}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText variant="body" className={disabled ? 'font-sans-semibold text-[15px] text-text-label' : 'font-sans-semibold text-[15px] text-text'}>
        {label}
      </AppText>
      {hint !== null && (
        <AppText variant="subtitle" className="text-[12px] text-text-label" numberOfLines={1}>
          {hint}
        </AppText>
      )}
    </Pressable>
  );
}
