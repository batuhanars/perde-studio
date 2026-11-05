import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

/** Ürün Ekle penceresinin büyük seçim düğmesi (ürün türleri, fon tarafı, bileşen adımları). */
export function ChoiceButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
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
