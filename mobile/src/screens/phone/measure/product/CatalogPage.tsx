import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchFabrics, type Fabric } from '@shared/domain/catalog';
import { fabricPriceUnitText, pricingCatalogScope } from '@shared/domain/pricingPanel';
import type { ProductLayer } from '@shared/domain/types';
import { compareTurkish } from '@shared/lib/text';
import { useKeyboardReveal } from '../../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../../components/ui/AppText';
import { placeholder } from '../../../../lib/placeholder';
import { useCatalogStore } from '../../../../store/catalogStore';
import { TOUCH, withBottomInset } from '../../../../theme/layout';
import { FabricFormBox } from '../../../catalog/FabricFormBox';
import { PhoneButton } from '../../PhoneButton';
import { ProductChip } from './ProductChip';

interface CatalogPageProps {
  layer: ProductLayer;
  readOnly: boolean;
  onPick: (fabricId: string | null) => void;
}

const title = (fabric: Fabric) => [fabric.model, fabric.color].filter(Boolean).join(', ');

/** Katalogdan kumaş ya da model seçme: arama, marka çipleri, tek dokunuşla seçim; katalogda yoksa yeni kayıt. */
export function CatalogPage({ layer, readOnly, onPick }: CatalogPageProps) {
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardReveal();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const { category, fabricUnits, newLabel } = pricingCatalogScope(layer);
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const deferredQuery = useDeferredValue(query);

  // `fabricUnits` her çizimde yeni dizi olabilir; bağımlılık ürün tipidir.
  const all = useMemo(() => searchFabrics(fabrics, '', fabricUnits, category), [fabrics, layer.type]);
  const brands = useMemo(() => [...new Set(all.map((fabric) => fabric.brand))].sort(compareTurkish), [all]);
  const results = useMemo(
    () => searchFabrics(all, deferredQuery).filter((fabric) => brand === null || fabric.brand === brand),
    [all, deferredQuery, brand]
  );

  return (
    <View className="flex-1" style={{ paddingBottom: keyboardHeight }}>
      {all.length > 0 && (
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
      )}

      <FlatList
        data={results}
        keyExtractor={(fabric) => fabric.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
        ListEmptyComponent={
          <AppText variant="subtitle" className="py-4">
            {all.length === 0 ? 'Kataloğunuzda bu ürün için kayıt yok.' : 'Bu aramaya uyan kayıt yok.'}
          </AppText>
        }
        renderItem={({ item: fabric }) => {
          const selected = fabric.id === layer.pricing.fabricId;
          return (
            <Pressable
              onPress={() => onPick(fabric.id)}
              disabled={readOnly}
              accessibilityRole="button"
              accessibilityLabel={`${fabric.brand}, ${title(fabric)}`}
              accessibilityState={{ selected, disabled: readOnly }}
              className={`flex-row items-center gap-3 border-b border-line py-2 ${readOnly ? 'opacity-60' : ''}`}
              style={{ minHeight: TOUCH.buttonMax }}
            >
              <View className="min-w-0 flex-1">
                <AppText className={`font-sans-semibold text-[16px] ${selected ? 'text-primary' : ''}`}>{title(fabric)}</AppText>
                <AppText variant="subtitle">{fabric.brand}</AppText>
              </View>
              <AppText className="font-num-semibold text-[15px]">{fabricPriceUnitText(fabric)}</AppText>
            </Pressable>
          );
        }}
      />

      {/* Klavye açıkken yer listeye kalır. */}
      {!readOnly && keyboardHeight === 0 && (
        <View
          className="gap-2 border-t border-line bg-surface px-3 pt-2"
          style={{ paddingBottom: withBottomInset(8, bottom) }}
        >
          <PhoneButton label="Yeni kayıt ekle" tone="dashed" onPress={() => setFormOpen(true)} />
          {layer.pricing.fabricId !== null && <PhoneButton label="Seçimi kaldır" tone="outline" onPress={() => onPick(null)} />}
        </View>
      )}

      <FabricFormBox
        visible={formOpen}
        fabric={null}
        lockedCategory={category}
        lockedUnit={layer.type === 'rustik' ? 'mt' : undefined}
        newLabelOverride={newLabel}
        onClose={() => setFormOpen(false)}
        onSaved={onPick}
      />
    </View>
  );
}
