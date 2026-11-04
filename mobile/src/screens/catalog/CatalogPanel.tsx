import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { ActionMenu } from '../../components/shared/ActionMenu';
import { BrandWatermark } from '../../components/shared/BrandWatermark';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import {
  brandsOf,
  catalogCategoryInfo,
  catalogSummary,
  emptyCatalogMessage,
  fabricsInCategory,
  filterFabricsByBrand,
  sameName,
  searchFabrics,
  variantsSummary,
  type CatalogCategory,
  type CatalogTab,
  type Fabric,
} from '../../domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { CatalogTabs } from './CatalogTabs';
import { confirmRemoveFabric } from './confirmRemoveFabric';
import { FabricFormBox } from './FabricFormBox';
import { FabricTable } from './FabricTable';
import { VariantsPanel } from './VariantsPanel';

/** Form durumu: kapalı / yeni kayıt / mevcut kaydı düzenle. */
type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; fabric: Fabric };

interface CatalogPanelProps {
  /** Açılışta seçili sekme (verilmezse Kumaş). */
  initialCategory?: CatalogTab;
  /** Seçili sekmenin özeti ("N kayıt · M marka"); ekran başlığın altına yazar. */
  onSummaryChange?: (summary: string) => void;
}

/**
 * Katalog gövdesi (Teslim K2): sekmeler, arama, "+ Yeni …", marka çipleri, tablo,
 * ⋮ menüsü ve form. Katalog ekranı ve ölçü ekranındaki `CatalogModal` aynı
 * bileşeni kullanır (kopya yok). Arşivliler görünmez (F7). Domain state
 * `catalogStore`da; sekme, arama, marka süzgeci ve form durumu geçici UI durumu.
 * Sekme değişince arama ve marka süzgeci sıfırlanır. Son sekme "Türler" (Revize V2): kayıt grubu değil, perde
 * türlerinin listesi (`VariantsPanel`).
 */
export function CatalogPanel({ initialCategory = 'fabric', onSummaryChange }: CatalogPanelProps) {
  const allFabrics = useCatalogStore((state) => state.fabrics);
  const allVariants = useCatalogStore((state) => state.productVariants);
  const [tab, setTab] = useState<CatalogTab>(initialCategory);
  // "Türler" sekmesinde kayıt grubu yok; aşağıdaki kayıt hesapları yalnız grup sekmesinde kullanılır.
  const category: CatalogCategory = tab === 'variants' ? 'fabric' : tab;
  const [query, setQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ kind: 'closed' });
  const [menu, setMenu] = useState<{ fabric: Fabric; anchor: Rect } | null>(null);

  const info = catalogCategoryInfo(category);
  const inGroup = fabricsInCategory(allFabrics, category);
  const brands = brandsOf(inGroup);
  // Seçili marka son kaydıyla birlikte kalktıysa "Tümü"ne düşer.
  const brand = selectedBrand === null ? null : (brands.find((name) => sameName(name, selectedBrand)) ?? null);
  const shown = filterFabricsByBrand(searchFabrics(allFabrics, query, undefined, category), brand);
  const emptyMessage = emptyCatalogMessage(inGroup.length, shown.length);
  const summary = tab === 'variants' ? variantsSummary(allVariants, 'jaluzi') : catalogSummary(allFabrics, category);

  useEffect(() => {
    onSummaryChange?.(summary);
  }, [summary, onSummaryChange]);

  function selectTab(next: CatalogTab) {
    if (next === tab) return;
    setTab(next);
    setQuery('');
    setSelectedBrand(null);
  }

  if (tab === 'variants') {
    return (
      <View className="flex-1">
        <CatalogTabs selected={tab} onSelect={selectTab} />
        <VariantsPanel />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <CatalogTabs selected={tab} onSelect={selectTab} />

      <View className="flex-row gap-3 px-6 pb-3 pt-5">
        <View
          className="flex-1 flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
          style={{ height: TOUCH.fieldHeight }}
        >
          <MaterialIcons name="search" size={21} className="text-text-label" />
          <TextInput allowFontScaling={false}
            value={query}
            onChangeText={setQuery}
            placeholder="Marka, model veya renk ara"
            placeholderTextColor="#8B999B"
            className="flex-1 font-sans text-[16.5px] text-text"
          />
        </View>
        <Pressable
          onPress={() => setForm({ kind: 'new' })}
          accessibilityLabel={info.newLabel}
          className="items-center justify-center rounded-xl bg-primary px-6"
          style={{
            height: TOUCH.fieldHeight,
            shadowColor: '#11243B',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: 2,
          }}
        >
          <AppText variant="body" className="font-sans-bold text-[17px] text-white">
            + {info.newLabel}
          </AppText>
        </Pressable>
      </View>

      {brands.length > 0 && (
        <View className="pb-3">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-6">
            {[null, ...brands].map((option) => {
              const selected = option === brand;
              return (
                <Pressable
                  key={option ?? '__all'}
                  onPress={() => setSelectedBrand(option)}
                  accessibilityLabel={option ?? 'Tümü'}
                  className={
                    selected
                      ? 'items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-4'
                      : 'items-center justify-center rounded-full border-[1.5px] border-line-strong bg-white px-4'
                  }
                  style={{ minHeight: TOUCH.rowMin }}
                >
                  <AppText
                    variant="body"
                    className={selected ? 'font-sans-bold text-[15.5px] text-white' : 'font-sans-bold text-[15.5px] text-text-secondary'}
                  >
                    {option ?? 'Tümü'}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {emptyMessage !== null ? (
        <BrandWatermark>
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            {emptyMessage}
          </AppText>
        </BrandWatermark>
      ) : (
        <FabricTable
          fabrics={shown}
          onPressFabric={(fabric) => setForm({ kind: 'edit', fabric })}
          onOpenMenu={(fabric, anchor) => setMenu({ fabric, anchor })}
        />
      )}

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
            {
              label: 'Düzenle',
              icon: 'edit',
              onPress: () => {
                setMenu(null);
                setForm({ kind: 'edit', fabric: menu.fabric });
              },
            },
            {
              label: 'Kaldır',
              icon: 'delete',
              danger: true,
              onPress: () => {
                setMenu(null);
                confirmRemoveFabric(menu.fabric);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      <FabricFormBox
        visible={form.kind !== 'closed'}
        fabric={form.kind === 'edit' ? form.fabric : null}
        initialCategory={category}
        onClose={() => setForm({ kind: 'closed' })}
      />
    </View>
  );
}
