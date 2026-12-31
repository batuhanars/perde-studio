import { Pressable, View } from 'react-native';

import type { Fabric } from '@shared/domain/catalog';
import { fabricPriceUnitText } from '@shared/domain/pricingPanel';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

const title = (fabric: Fabric) => [fabric.model, fabric.color].filter(Boolean).join(', ');

interface FabricRowProps {
  fabric: Fabric;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  /** Dokununca başka pencere açılan listede sağda ok. */
  chevron?: boolean;
}

/** Katalog satırı: model ve renk, marka, birim fiyat. */
export function FabricRow({ fabric, onPress, selected = false, disabled = false, chevron = false }: FabricRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${fabric.brand}, ${title(fabric)}`}
      accessibilityState={{ selected, disabled }}
      className={`flex-row items-center gap-3 border-b border-line py-2 ${disabled && !chevron ? 'opacity-60' : ''}`}
      style={{ minHeight: TOUCH.buttonMax }}
    >
      <View className="min-w-0 flex-1">
        <AppText className={`font-sans-semibold text-[16px] ${selected ? 'text-primary' : ''}`}>{title(fabric)}</AppText>
        <AppText variant="subtitle">{fabric.brand}</AppText>
      </View>
      <AppText className="font-num-semibold text-[15px]">{fabricPriceUnitText(fabric)}</AppText>
      {chevron && !disabled && <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />}
    </Pressable>
  );
}
