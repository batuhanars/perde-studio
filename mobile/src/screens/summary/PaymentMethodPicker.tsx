import { ChoiceChips } from '../../components/shared/ChoiceChips';
import { PAYMENT_METHODS, type PaymentMethod } from '@shared/domain/order';
import { toggleMethod } from './paymentFormDraft';

interface PaymentMethodPickerProps {
  value: PaymentMethod | null;
  onChange: (next: PaymentMethod | null) => void;
}

/** Ödeme türü seçimi (Teslim Revize AU), ödeme ve kapora penceresinde ortak. Seçili çipe tekrar dokunmak seçimi kaldırır. */
export function PaymentMethodPicker({ value, onChange }: PaymentMethodPickerProps) {
  return <ChoiceChips label="Ödeme Türü" options={PAYMENT_METHODS} value={value} onPress={(tapped) => onChange(toggleMethod(value, tapped))} />;
}
