import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TEMPLATES } from '../../../domain/template';
import type { TemplateType } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { TemplateCard } from './TemplateCard';

interface TemplatePickerProps {
  visible: boolean;
  onClose: () => void;
  /** Bir karta dokunulduğunda çağrılır. Seçici bunun ardından `onClose` ile kapatılır. */
  onSelect: (type: TemplateType) => void;
}

/**
 * Şablon seçici (F0-2, contract §7d). Ölçüler tasarımdan çıkarıldı
 * (`Perde Olcu Ekrani.dc.html` satır 471-495), göz kararı yok.
 *
 * Tasarımdan bilinçli sapma: karta dokunmak **tek adımda** pencereyi
 * oluşturur ve seçiciyi kapatır — tasarımdaki ayrı "Tuvale Ekle" butonu
 * yazılmadı (gerekçe contract §7d: seçim zaten sonradan değiştirilebilir,
 * onay adımı hiçbir şeyi korumuyor).
 */
export function TemplatePicker({ visible, onClose, onSelect }: TemplatePickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);

  function handleCardSelect(type: TemplateType) {
    onSelect(type);
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View
          className="overflow-hidden rounded-[18px] bg-surface-raised"
          style={{ width: pickerWidth, maxHeight: '85%' }}
        >
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title">Pencere Ekle · Şablon Seç</AppText>
            <Pressable
              onPress={onClose}
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <ScrollView>
            <View className="flex-row flex-wrap gap-3.5 px-6 pb-2.5 pt-[22px]">
              {TEMPLATES.map((definition) => (
                <TemplateCard key={definition.type} definition={definition} onSelect={handleCardSelect} />
              ))}
            </View>
          </ScrollView>

          <View className="items-center border-t border-line p-3">
            <AppText variant="subtitle" className="text-[13.5px] text-text-label">
              Şablonu sonra değiştirebilirsin.
            </AppText>
          </View>
        </View>
      </View>
    </Modal>
  );
}
