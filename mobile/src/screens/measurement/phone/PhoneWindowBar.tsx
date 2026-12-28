import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

interface PhoneWindowBarProps {
  roomName: string;
  /** Seçili pencerenin sırası (0'dan). */
  index: number;
  count: number;
  onOpenRooms: () => void;
  onGoTo: (index: number) => void;
  /** `null`: oda yok, "+" çizilmez. */
  onAddWindow: (() => void) | null;
}

/** Pencere satırı: solda oda adı (oda listesi), sağda "‹ Pencere 2/5 ›" ve "+". */
export function PhoneWindowBar({ roomName, index, count, onOpenRooms, onGoTo, onAddWindow }: PhoneWindowBarProps) {
  return (
    <View className="flex-row items-center border-b border-line pl-2 pr-1.5">
      <Pressable
        onPress={onOpenRooms}
        accessibilityRole="button"
        accessibilityLabel={`Oda: ${roomName}. Odaları aç`}
        className="flex-1 flex-row items-center gap-1 px-2"
        style={{ height: TOUCH.buttonMin }}
      >
        <AppText numberOfLines={1} className="shrink font-sans-semibold text-[18px]">
          {roomName}
        </AppText>
        <Ionicons name="chevron-down" size={18} color="#16304E" />
      </Pressable>

      {count > 0 && (
        <>
          <Arrow icon="chevron-back" label="Önceki pencere" disabled={index === 0} onPress={() => onGoTo(index - 1)} />
          <AppText numberOfLines={1} className="font-sans-semibold text-[15px]">
            {`Pencere ${index + 1}/${count}`}
          </AppText>
          <Arrow icon="chevron-forward" label="Sonraki pencere" disabled={index >= count - 1} onPress={() => onGoTo(index + 1)} />
        </>
      )}

      {onAddWindow !== null && (
        <Pressable
          onPress={onAddWindow}
          accessibilityRole="button"
          accessibilityLabel="Pencere Ekle"
          className="ml-1 items-center justify-center rounded-lg bg-primary-light"
          style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
        >
          <Ionicons name="add" size={26} color="#16304E" />
        </Pressable>
      )}
    </View>
  );
}

function Arrow({ icon, label, disabled, onPress }: { icon: 'chevron-back' | 'chevron-forward'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className="items-center justify-center"
      style={{ width: TOUCH.rowMin, height: TOUCH.rowMin, opacity: disabled ? 0.3 : 1 }}
    >
      <Ionicons name={icon} size={22} color="#16304E" />
    </Pressable>
  );
}
