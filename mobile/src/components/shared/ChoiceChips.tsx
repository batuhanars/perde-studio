import { Pressable, View } from 'react-native';

import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';

interface ChoiceChipsProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onPress: (tapped: T) => void;
}

/** Yan yana seçenek çipleri; satırı eşit paylaşır (`flex-1`, sabit genişlik yok). Seçimi kaldırma kuralı çağıranda. */
export function ChoiceChips<T extends string>({ label, options, value, onPress }: ChoiceChipsProps<T>) {
  return (
    <View className="gap-1.5">
      <AppText variant="label">{label}</AppText>
      <View className="flex-row gap-2">
        {options.map((option) => {
          const on = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onPress(option.value)}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${option.label}`}
              accessibilityState={{ selected: on }}
              className={
                on
                  ? 'flex-1 items-center justify-center rounded-[10px] bg-primary px-2'
                  : 'flex-1 items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-2'
              }
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText
                variant="body"
                className={on ? 'font-sans-bold text-[15px] text-white' : 'font-sans-bold text-[15px] text-text-secondary'}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
