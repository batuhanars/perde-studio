import { Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { ProductLayer } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { RustikAttachmentsContent } from './RustikAttachmentsContent';

interface RustikAttachmentsPickerProps {
  /** `null` iken kapalı. */
  rustikId: string | null;
  layers: readonly ProductLayer[];
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}

/**
 * Panelden sonradan "Perdeler" değiştirme (Teslim Revize H2/5). `GlassPicker`
 * ile aynı kabuk; içerik "Perde Ekle"nin rustik adımıyla aynı çoklu seçim.
 * Boş seçim de geçerli (rustik "perde seçilmemiş" görünür, H2/7).
 */
export function RustikAttachmentsPicker({ rustikId, layers, onConfirm, onClose }: RustikAttachmentsPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);
  const rustik = rustikId === null ? null : layers.find((layer) => layer.id === rustikId);

  return (
    <Modal visible={rustik !== null && rustik !== undefined && rustik.type === 'rustik'} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: pickerWidth, maxHeight: '90%' }}>
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title" numberOfLines={2} className="flex-1">
              Rustik · Perdeler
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
          {rustik !== null && rustik !== undefined && rustik.type === 'rustik' && (
            <RustikAttachmentsContent
              key={rustik.id}
              layers={layers}
              rustikId={rustik.id}
              initialIds={rustik.attachedLayerIds}
              confirmLabel="Tamam"
              requireSelection={false}
              onConfirm={onConfirm}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}
