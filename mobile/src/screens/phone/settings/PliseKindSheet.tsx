import { useState } from 'react';
import { View } from 'react-native';

import { fabricUnitLabel, findPliseKindVariant, priceToText, UNIT_DISPLAY_ORDER } from '@shared/domain/catalog';
import { OPTION_LABELS, type PliseKind } from '@shared/domain/productOptions';
import type { FabricUnit } from '@shared/domain/types';
import { AppText } from '../../../components/ui/AppText';
import { useCatalogStore } from '../../../store/catalogStore';
import { savePliseKindRow } from '../../settings/variantRowSave';
import { BottomSheet } from '../BottomSheet';
import { ProductChip } from '../measure/product/ProductChip';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/** Sabit plise türü: ad koddan gelir, yalnız birim ve tutar girilir (boş tutar = ücretsiz). */
export function PliseKindSheet({ kind, onClose }: { kind: PliseKind; onClose: () => void }) {
  const row = findPliseKindVariant(useCatalogStore.getState().productVariants, kind);
  const [unit, setUnit] = useState<FabricUnit>(row?.unit ?? 'm2');
  const [priceText, setPriceText] = useState(priceToText(row?.unitPrice ?? null));
  const [error, setError] = useState<string | null>(null);

  function save() {
    const result = savePliseKindRow(kind, priceText, unit);
    if (result.ok) onClose();
    else setError(result.error);
  }

  return (
    <BottomSheet title={OPTION_LABELS.pliseKind[kind]} onClose={onClose}>
      <View className="gap-1.5">
        <AppText variant="label">Birim</AppText>
        <View className="flex-row gap-2">
          {UNIT_DISPLAY_ORDER.map((option) => (
            <View key={option} className="flex-1">
              <ProductChip label={fabricUnitLabel(option)} on={option === unit} onPress={() => setUnit(option)} />
            </View>
          ))}
        </View>
      </View>
      <PhoneTextField
        label={`Tutar (TL / ${fabricUnitLabel(unit)})`}
        value={priceText}
        onChangeText={(text) => {
          setPriceText(text);
          setError(null);
        }}
        keyboardType="decimal-pad"
      />
      <AppText variant="subtitle">Tutar boşsa tür ücretsizdir.</AppText>
      {error !== null && <AppText className="font-sans-semibold text-[14.5px] text-danger-fg">{error}</AppText>}
      <PhoneButton label="Kaydet" onPress={save} />
    </BottomSheet>
  );
}
