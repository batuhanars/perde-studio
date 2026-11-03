import { Pressable, ScrollView } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { CATALOG_CATEGORIES, type CatalogCategory } from '../../domain/catalog';
import { TOUCH } from '../../theme/layout';

interface CatalogTabsProps {
  selected: CatalogCategory;
  onSelect: (category: CatalogCategory) => void;
}

/**
 * Katalog grupları sekmesi (Teslim K2): beş sekme `CATALOG_CATEGORIES` sırasıyla.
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
      {CATALOG_CATEGORIES.map((info) => {
        const on = info.category === selected;
        return (
          <Pressable
            key={info.category}
            onPress={() => onSelect(info.category)}
            accessibilityLabel={info.label}
            accessibilityState={{ selected: on }}
            className={on ? 'items-center justify-center border-b-[3px] border-primary px-4' : 'items-center justify-center border-b-[3px] border-transparent px-4'}
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText
              variant="body"
              className={on ? 'font-sans-bold text-[16.5px] text-primary' : 'font-sans-bold text-[16.5px] text-text-secondary'}
            >
              {info.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
