import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import type { CatalogCategory } from '@shared/domain/catalog';
import { CATALOG_MODAL_HEIGHT_RATIO, clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { CatalogPanel } from './CatalogPanel';

interface CatalogModalProps {
  visible: boolean;
  /** Açılışta seçili sekme (fiyat penceresinden ürünün grubu). */
  initialCategory?: CatalogCategory;
  onClose: () => void;
}

/**
 * Ölçü ekranından açılan Katalog kutusu (Teslim K4): tam ekrana yakın, başlık
 * "Katalog", kapat ×, gövde `CatalogPanel`. Ekleme, düzenleme ve kaldırma ana
 * ekranla aynı bileşendir. Panel yalnız açıkken mount edilir: her açılış taze
 * sekme/arama durumu. Fiyat penceresinin (kendisi de `Modal`) içinden de açılır;
 * `FabricFormBox`ın aynı pencerede açılmasıyla aynı iç içe `Modal` deseni.
 * Mevcut katmanların birim fiyatı katalogdan etkilenmez (F5).
 */
export function CatalogModal({ visible, initialCategory, onClose }: CatalogModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.catalogModal);
  const boxHeight = screenHeight * CATALOG_MODAL_HEIGHT_RATIO;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && (
        <View className="flex-1 items-center justify-center bg-black/40">
          <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, height: boxHeight }}>
            <View className="flex-row items-center justify-between gap-3 border-b border-line bg-white px-5 py-3.5">
              <AppText variant="title" className="flex-1 font-sans-bold text-[22px]" numberOfLines={1}>
                Katalog
              </AppText>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>
            <CatalogPanel initialCategory={initialCategory} />
          </View>
        </View>
      )}
    </Modal>
  );
}
