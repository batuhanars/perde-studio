import { Pressable, ScrollView } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { CATALOG_CATEGORIES, VARIANTS_TAB_LABEL, type CatalogTab } from '../../domain/catalog';
import { TOUCH } from '../../theme/layout';

interface CatalogTabsProps {
  selected: CatalogTab;
  onSelect: (tab: CatalogTab) => void;
}

/** Sekme listesi: beş grup, sonda "Türler" (Revize V2). */
const TABS: readonly { id: CatalogTab; label: string }[] = [
  ...CATALOG_CATEGORIES.map((info) => ({ id: info.category as CatalogTab, label: info.label })),
  { id: 'variants', label: VARIANTS_TAB_LABEL },
];

/**
 * Katalog grupları sekmesi (Teslim K2): beş sekme `CATALOG_CATEGORIES` sırasıyla, sonra "Türler" (Revize V2).
 * Dokunma hedefi `TOUCH.rowMin`; dar ekranda yatay kayar, sabit genişlik yok.
 * Sekmede kayıt sayısı yok, yalnız etiket (sayı alt metinde).
 */
export function CatalogTabs({ selected, onSelect }: CatalogTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="grow-0 border-b border-line bg-white"
      contentContainerClassName="gap-2 px-6"
    >
      {TABS.map((tab) => {
        const on = tab.id === selected;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onSelect(tab.id)}
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: on }}
            className={on ? 'items-center justify-center border-b-[3px] border-primary px-4' : 'items-center justify-center border-b-[3px] border-transparent px-4'}
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText
              variant="body"
              className={on ? 'font-sans-bold text-[16.5px] text-primary' : 'font-sans-bold text-[16.5px] text-text-secondary'}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
