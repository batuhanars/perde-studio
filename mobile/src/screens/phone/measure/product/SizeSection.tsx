import type { Ref } from 'react';
import { View } from 'react-native';

import { formatMeasurement } from '@shared/domain/measurement';
import { layerMissingSizes } from '@shared/domain/missing';
import { isSizeOptional } from '@shared/domain/product';
import { quickSizeSuggestions, type ProductField, type QuickSizeSuggestion } from '@shared/domain/quickProducts';
import { AppText } from '../../../../components/ui/AppText';
import { PhoneButton } from '../../PhoneButton';
import { MeasureField } from '../MeasureField';
import { ProductSection } from './ProductSection';
import type { ProductPlace, useQuickProduct } from './useQuickProduct';

export interface FieldSectionProps {
  item: ReturnType<typeof useQuickProduct>;
  readOnly: boolean;
  open: boolean;
  onToggle: () => void;
  activeRef: Ref<View>;
}

function suggestionText({ kind, width, height }: QuickSizeSuggestion): string {
  if (kind === 'height') return `Yükseklik: ${formatMeasurement(height)}`;
  return `${kind === 'glass' ? 'Cam' : 'Toplam'}: ${formatMeasurement(width)} × ${formatMeasurement(height)}`;
}

/** Ürünün kendi ölçüsü: genişlik (rustikte uzunluk) ve yükseklik; pencereden gelen değer soluk, altında öneriler. */
export function SizeSection({ item, place, readOnly, open, onToggle, activeRef }: FieldSectionProps & { place: ProductPlace }) {
  const { main, row, sizes, keypad } = item;
  const { win } = place;
  const active = keypad.session.target;
  const isLength = sizes.height === null;
  const optional = isSizeOptional(main);
  const suggestions = readOnly
    ? []
    : quickSizeSuggestions(win, main).filter(
        (suggestion) =>
          (suggestion.width !== null && suggestion.width !== sizes.width.value) ||
          (suggestion.height !== null && suggestion.height !== sizes.height?.value)
      );
  const derived = sizes.width.fromWindow || sizes.height?.fromWindow === true;

  const field = (name: Extract<ProductField, 'width' | 'height'>, label: string, size: { value: number | null; fromWindow: boolean }) => (
    <MeasureField
      stacked
      label={label}
      value={size.value}
      editing={active === name ? keypad.session.text : null}
      fresh={!keypad.session.typed}
      derived={size.fromWindow}
      optional={optional}
      disabled={readOnly}
      onPress={() => keypad.open(name)}
      activeRef={activeRef}
    />
  );

  return (
    <ProductSection
      title="Ölçü"
      summary={isLength && sizes.width.value === null ? 'Girilmedi' : row.size}
      attention={layerMissingSizes(main, win.productLayers) > 0}
      open={open}
      onToggle={onToggle}
    >
      <View className="flex-row gap-2">
        {field('width', isLength ? 'Uzunluk (cm)' : 'Genişlik (cm)', sizes.width)}
        {sizes.height !== null && field('height', 'Yükseklik (cm)', sizes.height)}
      </View>
      {derived && (
        <AppText variant="subtitle">
          {main.type === 'fon'
            ? 'Diğer fondan geldi. Farklıysa üstüne dokunup yazın.'
            : 'Pencereden geldi. Farklıysa üstüne dokunup yazın.'}
        </AppText>
      )}
      {suggestions.map((suggestion) => (
        <PhoneButton
          key={`${suggestion.kind}-${suggestion.width}`}
          label={suggestionText(suggestion)}
          tone="outline"
          onPress={() => item.useSuggestion(suggestion)}
        />
      ))}
    </ProductSection>
  );
}
