import { Pressable } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { TOUCH } from '../../../../theme/layout';

interface ProductChipProps {
  label: string;
  on: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** Seçim çipi (marka, tür, pile, cam). */
export function ProductChip({ label, on, disabled = false, onPress }: ProductChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled }}
      className={`items-center justify-center rounded-xl border-[1.5px] px-4 py-1.5 ${on ? 'border-primary bg-primary' : 'border-line-strong bg-white'}`}
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText className={`font-sans-bold text-[15px] ${on ? 'text-white' : 'text-text'}`}>{label}</AppText>
    </Pressable>
  );
}
