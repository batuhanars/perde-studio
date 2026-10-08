import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { formatMeasurement } from '../../../domain/measurement';
import type { WidthSegment } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';

interface GlassPickerProps {
  visible: boolean;
  /** Başlık için ürünün panel etiketi ("Stor 1"); başlık "<etiket> · Cam". */
  layerLabel: string;
  segments: readonly WidthSegment[];
  /** Şu anki seçim: cam `id`si ya da "Tüm camlar" için `null`. */
  selectedSegmentId: string | null;
  /** `null` = "Tüm camlar". */
  onSelect: (segmentId: string | null) => void;
  onClose: () => void;
}

/**
 * "Camı Değiştir" penceresi (§3i-E2). `ProductPicker`ın fon "Sol / Sağ"
 * adımıyla aynı kabuk: başlık, ✕ ve seçenek düğmeleri. Seçenekler soldan sağa
 * "Cam 1", "Cam 2" … ve en sonda "Tüm camlar"; her camın altında genişliği
 * (boşsa `?`) durur, usta çizimdeki C'yi bu sayıdan eşler. Çok camda (kış
 * bahçesi, 23 cam) liste kaydırılır, pencere ekrandan taşmaz. ✕ hiçbir şeyi
 * değiştirmez; seçimde pencere kapanır.
 */
export function GlassPicker({ visible, layerLabel, segments, selectedSegmentId, onSelect, onClose }: GlassPickerProps) {
  const { width: screenWidth } = useWindowDimensions();
  const pickerWidth = clampWidth(screenWidth, LAYOUT.templatePicker);
  const glasses = segments.filter((segment) => segment.kind === 'glass');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/40">
        <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: pickerWidth, maxHeight: '90%' }}>
          <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
            <AppText variant="title">{`${layerLabel} · Cam`}</AppText>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Kapat"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="close" size={22} className="text-text-secondary" />
            </Pressable>
          </View>

          <ScrollView contentContainerClassName="flex-row flex-wrap gap-3 p-6">
            {glasses.map((glass, index) => (
              <GlassChoice
                key={glass.id}
                label={`Cam ${index + 1}`}
                detail={formatMeasurement(glass.width)}
                selected={selectedSegmentId === glass.id}
                onPress={() => onSelect(glass.id)}
              />
            ))}
            <GlassChoice
              label="Tüm camlar"
              detail={null}
              selected={selectedSegmentId === null}
              onPress={() => onSelect(null)}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function GlassChoice({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail: string | null;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected }}
      style={{ minHeight: TOUCH.productType, minWidth: 120, flexGrow: 1, flexBasis: 0 }}
      className={
        selected
          ? 'items-center justify-center rounded-xl border-[1.5px] border-primary bg-primary-light py-2'
          : 'items-center justify-center rounded-xl border-[1.5px] border-line-soft bg-white py-2'
      }
    >
      <AppText variant="body" className="font-sans-bold text-[19px] text-text">
        {label}
      </AppText>
      {detail !== null && (
        <AppText variant="body" className="font-sans-semibold text-[13px] text-text-secondary">
          {detail}
        </AppText>
      )}
    </Pressable>
  );
}
