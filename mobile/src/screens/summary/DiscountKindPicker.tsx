import { ChoiceChips } from '../../components/shared/ChoiceChips';
import { DISCOUNT_KINDS, type DiscountKind } from '@shared/domain/orderDiscount';

const OPTIONS = DISCOUNT_KINDS.map(({ kind, label }) => ({ value: kind, label }));

/** İskonto türü: Tutar, Yüzde, Bölen; tablet ve telefon penceresinde ortak. Biri hep seçilidir. */
export function DiscountKindPicker({ value, onChange }: { value: DiscountKind; onChange: (next: DiscountKind) => void }) {
  return <ChoiceChips label="İskonto Türü" options={OPTIONS} value={value} onPress={onChange} />;
}
