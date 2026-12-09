import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { PAYMENT_METHODS, type PaymentMethod } from '@shared/domain/order';
import { TOUCH } from '../../theme/layout';
import { toggleMethod } from './paymentFormDraft';

interface PaymentMethodPickerProps {
  value: PaymentMethod | null;
  onChange: (next: PaymentMethod | null) => void;
}

/**
 * Ödeme türü seçimi (Teslim Revize AU): üç çip yan yana, ödeme ve kapora penceresinde ortak. Görsel dil ölçü
 * ekranındaki seçenek çipleriyle (`ProductOptionsContent` `ChipSection`) aynı; çipler satırı eşit paylaşır (`flex-1`,
 * sabit genişlik yok). Seçili çipe tekrar dokunmak seçimi kaldırır. Etiketler `PAYMENT_METHODS`ta, tek yerde.
 */
export function PaymentMethodPicker({ value, onChange }: PaymentMethodPickerProps) {
  return (
    <View className="gap-1.5">
      <AppText variant="label">Ödeme Türü</AppText>
      <View className="flex-row gap-2">
        {PAYMENT_METHODS.map((method) => {
          const on = value === method.value;
          return (
            <Pressable
              key={method.value}
              onPress={() => onChange(toggleMethod(value, method.value))}
              accessibilityRole="button"
              accessibilityLabel={`Ödeme türü, ${method.label}`}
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
                {method.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
