import { useMemo } from 'react';
import { View } from 'react-native';

import { brandChoices } from '@shared/domain/brand';
import { AppText } from '../../components/ui/AppText';
import { useCatalogStore } from '../../store/catalogStore';
import { PhoneButton } from '../phone/PhoneButton';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';

/** "Ürün gelecek" kaydının markası: arşivdekiler yalnız kayıtta seçiliyse görünür. */
export function BrandField({ value, onChange }: { value: string | null; onChange: (brandId: string | null) => void }) {
  const brands = useCatalogStore((state) => state.brands);
  const choices = useMemo(
    () => brandChoices(brands.filter((brand) => brand.archivedAt === null || brand.id === value), '').matches,
    [brands, value]
  );

  return (
    <View className="gap-1.5">
      <AppText variant="label">{CALENDAR_TEXT.brand}</AppText>
      <View className="flex-row flex-wrap gap-2">
        {[{ id: null, name: CALENDAR_TEXT.noBrand }, ...choices].map((brand) => (
          <PhoneButton key={brand.id ?? 'none'} label={brand.name} tone={brand.id === value ? 'primary' : 'outline'} onPress={() => onChange(brand.id)} />
        ))}
      </View>
    </View>
  );
}
