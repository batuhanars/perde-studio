import { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { hasOptions } from '../../../domain/productOptions';
import type { Window } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { ProductOptionsContent } from './ProductOptionsContent';

interface ProductOptionsModalProps {
  win: Window;
  /** `null` iken kapalı. Katman her render'da `win`den okunur; seçeneği olmayan ya da silinen katmanda kapanır. */
  layerId: string | null;
  /** Panel etiketi ("Jaluzi 1", "Plise 1 · Üst" …). */
  layerLabel: string;
  onClose: () => void;
  /** Verilirse (hızlı menüden açılış) başlıkta geri oku görünür ve "Tamam" bunu çağırır. */
  onBack?: () => void;
}

/**
 * "Seçenekler" penceresi (Teslim Revize L5): `ProductOptionsContent`i sarar. Değişiklikler anında
 * yazılır, "Tamam" yalnız kapatır (geri al zaten var). Klavye açılınca (kasa rengi) kutu görünür kalır:
 * klavye yüksekliği dış kapsayıcının alt iç boşluğuna yazılır (`FormModal` ile aynı yöntem).
 */
export function ProductOptionsModal({ win, layerId, layerLabel, onClose, onBack }: ProductOptionsModalProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.templatePicker);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const layer = layerId === null ? null : (win.productLayers.find((candidate) => candidate.id === layerId) ?? null);
  const open = layer !== null && hasOptions(layer.type);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  function handleDone() {
    // Açık klavyedeki metin kutusu odak kaybında yazar; kapanmadan önce odağı bırak.
    Keyboard.dismiss();
    (onBack ?? onClose)();
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onBack ?? onClose}>
      {layer !== null && open && (
        <View className="flex-1 items-center justify-center bg-black/40" style={{ paddingBottom: keyboardHeight }}>
          <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, maxHeight: '90%', flexShrink: 1 }}>
            <View className="flex-row items-center gap-3 border-b border-line bg-white p-5">
              <AppText variant="title" numberOfLines={2} className="flex-1">
                {`${layerLabel} · Seçenekler`}
              </AppText>
              {onBack !== undefined && (
                <Pressable
                  onPress={handleDone}
                  accessibilityLabel="Geri"
                  className="items-center justify-center rounded-xl border border-line"
                  style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
                >
                  <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>

            <ScrollView style={{ flexShrink: 1 }} contentContainerClassName="p-6" keyboardShouldPersistTaps="handled">
              <ProductOptionsContent win={win} layer={layer} />
            </ScrollView>

            <View className="border-t border-line bg-white p-5">
              <Pressable
                onPress={handleDone}
                accessibilityLabel="Tamam"
                className="items-center justify-center rounded-xl bg-primary"
                style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
              >
                <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                  Tamam
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}
