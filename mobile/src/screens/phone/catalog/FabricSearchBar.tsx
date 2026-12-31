import { ScrollView, TextInput, View } from 'react-native';

import { placeholder } from '../../../lib/placeholder';
import { TOUCH } from '../../../theme/layout';
import { ProductChip } from '../measure/product/ProductChip';
import type { useFabricSearch } from './useFabricSearch';

/** Arama kutusu ve (birden çok marka varsa) marka çipleri. */
export function FabricSearchBar({ search }: { search: ReturnType<typeof useFabricSearch> }) {
  const { query, setQuery, brand, setBrand, brands } = search;
  return (
    <View className="gap-2 px-3 pt-3">
      <TextInput
        allowFontScaling={false}
        value={query}
        onChangeText={setQuery}
        {...placeholder('Marka, model veya renk ara')}
        accessibilityLabel="Marka, model veya renk ara"
        className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
        style={{ height: TOUCH.fieldHeight }}
      />
      {brands.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerClassName="gap-2">
          {[null, ...brands].map((name) => (
            <ProductChip key={name ?? ''} label={name ?? 'Tümü'} on={brand === name} onPress={() => setBrand(name)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
