import { useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { emptyGlassIds, innerWalls } from '../../../domain/product';
import { MECHANICAL_TYPES, PRODUCT_GROUPS, PRODUCT_TYPES } from '../../../domain/productTypes';
import type { CurtainSide, MechanicalProductType, ProductType, Window } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { countGlasses, isMechanicalType } from '../../../theme/mechanicalRows';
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
}

const SIDE_LABELS: Record<CurtainSide, string> = { left: 'Sol', right: 'Sağ' };

/**
 * "Ürün Ekle" penceresi (Ölçü Modeli v2 §3f, Teslim Revize L2). Üç grup başlıklı:
 * Kumaş (Tül, Fon, Güneşlik) · Mekanik (Stor, Dikey Stor, Zebra, Tül Stor, Jaluzi, Plise) ·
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
}: ProductPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);
  const [choosingFonSide, setChoosingFonSide] = useState(false);
  const [choosingRustik, setChoosingRustik] = useState(false);
  const [allEmptyGlasses, setAllEmptyGlasses] = useState(false);

  const middleWalls = innerWalls(win.widthSegments);
  // Anahtar yalnız 2+ camda görünür (§3j/3); hiçbir tür için boş cam yoksa pasif.
  const showBulkSwitch = countGlasses(win.widthSegments) >= 2;
  const bulkAvailable = MECHANICAL_TYPES.some((type) => emptyGlassIds(win.widthSegments, win.productLayers, type).length > 0);
  const bulkOn = showBulkSwitch && bulkAvailable && allEmptyGlasses;

  function handleClose() {
    setChoosingFonSide(false); // her açılış temiz başlasın
    setChoosingRustik(false);
    setAllEmptyGlasses(false);
    onClose();
  }

  function isDisabled(type: ProductType): boolean {
    if (type === 'tul') return false; // pencere başına sınır yok (B-b)
    if (type === 'rustik') return false; // Teslim J3: rustik hep açık, atamasız da eklenir
    if (type === 'fon') return false; // fon hep eklenebilir (M6)
    if (type === 'guneslik') return false; // pencere başına sınır yok (F8)
    if (type === 'duvar_kagidi') return false; // pencere başına sınır yok (L2)
    if (bulkOn && isMechanicalType(type)) return emptyGlassIds(win.widthSegments, win.productLayers, type).length === 0;
    return false;
  }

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
            <AppText variant="title">{choosingFonSide ? 'Fon · Taraf' : choosingRustik ? 'Rustik · Perdeler' : 'Ürün Ekle'}</AppText>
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
          ) : (
          <ScrollView contentContainerClassName="gap-3 p-6">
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
              <View className="flex-row flex-wrap gap-3">
                {(['left', 'right'] as const).map((side) => (
                  <ChoiceButton key={side} label={SIDE_LABELS[side]} disabled={false} onPress={() => handleSidePress(side)} />
                ))}
                <ChoiceButton label="Sol + Sağ" disabled={false} onPress={() => handlePairPress()} />
                {/* Orta (M6): ilk ve son parça dışındaki duvarlar; biri varsa "Orta", birden çoksa "Orta 1", "Orta 2" ... */}
                {middleWalls.map((wall, index) => (
                  <ChoiceButton
                    key={wall.id}
                    label={middleWalls.length === 1 ? 'Orta' : `Orta ${index + 1}`}
                    disabled={false}
                    onPress={() => handlePairPress(wall.id)}
                  />
                ))}
              </View>
            ) : (
              PRODUCT_GROUPS.map(({ group, label }) => (
                <View key={group} className="gap-2">
                  <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
                    {label}
                  </AppText>
                  <View className="flex-row flex-wrap gap-3">
                    {PRODUCT_TYPES.filter((definition) => definition.group === group).map((definition) => (
                      <ChoiceButton
                        key={definition.type}
                        label={definition.label}
                        disabled={isDisabled(definition.type)}
                        onPress={() => handleTypePress(definition.type)}
                      />
                    ))}
                  </View>
                </View>
              ))
            )}
          </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function ChoiceButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={{ height: TOUCH.productType, minWidth: 120, flexGrow: 1, flexBasis: 0 }}
      className={
        disabled
          ? 'items-center justify-center rounded-xl bg-line'
          : 'items-center justify-center rounded-xl border-[1.5px] border-line-soft bg-white'
      }
    >
      <AppText
        variant="body"
        className={disabled ? 'font-sans-bold text-[19px] text-text-label' : 'font-sans-bold text-[19px] text-text'}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
