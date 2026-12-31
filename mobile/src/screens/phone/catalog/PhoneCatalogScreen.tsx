import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import {
  activeFabrics,
  CATALOG_CATEGORIES,
  catalogCategoryInfo,
  searchFabrics,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog';
import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { withBottomInset } from '../../../theme/layout';
import { FabricFormBox } from '../../catalog/FabricFormBox';
import { ProductChip } from '../measure/product/ProductChip';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { FabricRow } from './FabricRow';
import { FabricSearchBar } from './FabricSearchBar';
import { useFabricSearch } from './useFabricSearch';

/** Telefonda katalog: beş grup, arama, marka süzgeci; satıra dokununca düzenleme (kaldırma formun içinde). */
export function PhoneCatalogScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardReveal();
  const readOnly = useAccountReadOnly();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const [category, setCategory] = useState<CatalogCategory>('fabric');
  const [form, setForm] = useState<{ fabric: Fabric | null } | null>(null);

  const total = useMemo(() => activeFabrics(fabrics).length, [fabrics]);
  const all = useMemo(() => searchFabrics(fabrics, '', undefined, category), [fabrics, category]);
  const search = useFabricSearch(all);

  return (
    <View className="flex-1 bg-surface" style={{ paddingBottom: keyboardHeight }}>
      <PhoneHeader title="Katalog" subtitle={total > 0 ? `${total} ürün` : undefined} onBack={() => router.back()} />
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-2 px-3"
        >
          {CATALOG_CATEGORIES.map((info) => (
            <ProductChip
              key={info.category}
              label={info.label}
              on={info.category === category}
              onPress={() => {
                search.reset();
                setCategory(info.category);
              }}
            />
          ))}
        </ScrollView>
      </View>
      {all.length > 0 && <FabricSearchBar search={search} />}

      <FlatList
        data={search.results}
        keyExtractor={(fabric) => fabric.id}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: readOnly ? withBottomInset(12, bottom) : 12 }}
        ListEmptyComponent={
          <AppText variant="subtitle" className="py-4">
            {all.length === 0
              ? `Bu grupta kayıt yok.${readOnly ? '' : ' Tek tek ekleyebilir ya da ölçü alırken ekleyebilirsiniz.'}`
              : 'Bu aramaya uyan kayıt yok.'}
          </AppText>
        }
        renderItem={({ item }) => <FabricRow fabric={item} chevron disabled={readOnly} onPress={() => setForm({ fabric: item })} />}
      />

      {/* Klavye açıkken yer listeye kalır. */}
      {!readOnly && keyboardHeight === 0 && (
        <View className="border-t border-line bg-surface px-3 pt-2" style={{ paddingBottom: withBottomInset(8, bottom) }}>
          <PhoneButton label={catalogCategoryInfo(category).newLabel} onPress={() => setForm({ fabric: null })} />
        </View>
      )}

      <FabricFormBox
        visible={form !== null}
        fabric={form?.fabric ?? null}
        initialCategory={category}
        removable
        onClose={() => setForm(null)}
      />
    </View>
  );
}
