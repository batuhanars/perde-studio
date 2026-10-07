import { useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { availableFonSides, hasTul, PRODUCT_TYPES } from '../../../domain/product';
import type { CurtainSide, MechanicalProductType, ProductType, Window } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';

interface ProductPickerProps {
  visible: boolean;
  win: Window;
  onClose: () => void;
  onAddTul: () => void;
  onAddFon: (side: CurtainSide) => void;
  onAddMechanical: (type: MechanicalProductType) => void;
}

const SIDE_LABELS: Record<CurtainSide, string> = { left: 'Sol', right: 'Sağ' };

/**
 * "Perde Ekle" penceresi (Ölçü Modeli v2 §3f). Sıra: Tül · Fon · Stor ·
 * Jaluzi · Plise. Konum seçimi YOK (ürün parçaya bağlı değil).
 *
 * | Seçim | Davranış |
 * |---|---|
 * | Tül | Pencerede tül varsa pasif. Yoksa ekler. |
 * | Fon | Önce Sol / Sağ sorulur. Dolu taraf pasif, iki taraf da doluysa "Fon" pasif. |
 * | Stor / Jaluzi / Plise | Doğrudan sona eklenir. |
 *
 * Pasiflik yalnız arayüzün kolaylığı: kural store'da da korunuyor (dolu
 * tarafa ya da ikinci tüle çağrı sessizce yok sayılır). Ekleme sonrası
 * pencere kapanır; tasarımın kumaş/miktar/fiyat adımları Faz 0 dışı.
 */
export function ProductPicker({ visible, win, onClose, onAddTul, onAddFon, onAddMechanical }: ProductPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);
  const [choosingFonSide, setChoosingFonSide] = useState(false);

  const fonSides = availableFonSides(win.productLayers);
  const tulTaken = hasTul(win.productLayers);

  function handleClose() {
    setChoosingFonSide(false); // her açılış temiz başlasın
    onClose();
  }

  function isDisabled(type: ProductType): boolean {
    if (type === 'tul') return tulTaken;
    if (type === 'fon') return fonSides.length === 0;
    return false;
  }

  function handleTypePress(type: ProductType) {
    if (isDisabled(type)) return;
    if (type === 'fon') {
      setChoosingFonSide(true);
      return;
    }
    if (type === 'tul') onAddTul();
    else onAddMechanical(type);
    handleClose();
  }

  function handleSidePress(side: CurtainSide) {
    if (!fonSides.includes(side)) return;
    onAddFon(side);
    handleClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: pickerWidth, maxHeight: '90%' }}>
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title">{choosingFonSide ? 'Fon · Taraf' : 'Perde Ekle'}</AppText>
            <Pressable
              onPress={handleClose}
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <View className="flex-row flex-wrap gap-3 p-6">
            {choosingFonSide
              ? (['left', 'right'] as const).map((side) => (
                  <ChoiceButton
                    key={side}
                    label={SIDE_LABELS[side]}
                    disabled={!fonSides.includes(side)}
                    onPress={() => handleSidePress(side)}
                  />
                ))
              : PRODUCT_TYPES.map((definition) => (
                  <ChoiceButton
                    key={definition.type}
                    label={definition.label}
                    disabled={isDisabled(definition.type)}
                    onPress={() => handleTypePress(definition.type)}
                  />
                ))}
          </View>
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
