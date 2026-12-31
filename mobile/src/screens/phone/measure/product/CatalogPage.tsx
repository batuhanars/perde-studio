import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchFabrics } from '@shared/domain/catalog';
import { pricingCatalogScope } from '@shared/domain/pricingPanel';
import type { ProductLayer } from '@shared/domain/types';
import { useKeyboardReveal } from '../../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../../components/ui/AppText';
import { useCatalogStore } from '../../../../store/catalogStore';
import { withBottomInset } from '../../../../theme/layout';
import { FabricFormBox } from '../../../catalog/FabricFormBox';
import { FabricRow } from '../../catalog/FabricRow';
import { FabricSearchBar } from '../../catalog/FabricSearchBar';
import { useFabricSearch } from '../../catalog/useFabricSearch';
import { PhoneButton } from '../../PhoneButton';

interface CatalogPageProps {
  layer: ProductLayer;
  readOnly: boolean;
  onPick: (fabricId: string | null) => void;
}

/** Katalogdan kumaş ya da model seçme: arama, marka çipleri, tek dokunuşla seçim; katalogda yoksa yeni kayıt. */
export function CatalogPage({ layer, readOnly, onPick }: CatalogPageProps) {
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardReveal();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const { category, fabricUnits, newLabel } = pricingCatalogScope(layer);
  const [formOpen, setFormOpen] = useState(false);

  // `fabricUnits` her çizimde yeni dizi olabilir; bağımlılık ürün tipidir.
  const all = useMemo(() => searchFabrics(fabrics, '', fabricUnits, category), [fabrics, layer.type]);
  const search = useFabricSearch(all);
  const { results } = search;

  return (
    <View className="flex-1" style={{ paddingBottom: keyboardHeight }}>
      {all.length > 0 && <FabricSearchBar search={search} />}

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
        renderItem={({ item: fabric }) => (
          <FabricRow
            fabric={fabric}
            selected={fabric.id === layer.pricing.fabricId}
            disabled={readOnly}
            onPress={() => onPick(fabric.id)}
          />
        )}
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
