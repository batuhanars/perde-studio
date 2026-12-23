import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

/** Seçim hücresinin satırdaki esnek ölçüsü; satırdaki boş hücre de bunu kullanır (eşit genişlik). */
export const CHOICE_CELL_STYLE = { minWidth: 120, flexGrow: 1, flexBasis: 0 } as const;

/**
 * Ürün Ekle penceresinin büyük seçim düğmesi (ürün türleri, fon tarafı, bileşen adımları). `hint` yalnız pasifken
 * etiketin altında görünür: düğmenin neden kapalı olduğu.
 */
export function ChoiceButton({
  label,
  disabled,
  onPress,
  hint,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  hint?: string | null;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={{ height: TOUCH.productType, ...CHOICE_CELL_STYLE }}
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
      {disabled && hint != null && (
        <AppText variant="subtitle" className="text-center text-[12.5px] text-text-label" numberOfLines={1}>
          {hint}
        </AppText>
      )}
    </Pressable>
  );
}
