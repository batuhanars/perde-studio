import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { ActionMenu } from '../../components/shared/ActionMenu';
import { BrandWatermark } from '../../components/shared/BrandWatermark';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import {
  activeFabrics,
  brandsOf,
  catalogSummary,
  emptyCatalogMessage,
  filterFabricsByBrand,
  sameName,
  searchFabrics,
  type Fabric,
} from '../../domain/catalog';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { confirmRemoveFabric } from './confirmRemoveFabric';
import { FabricFormBox } from './FabricFormBox';
import { FabricTable } from './FabricTable';

/** Form durumu: kapalı / yeni kumaş / mevcut kumaşı düzenle. */
type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; fabric: Fabric };

/**
 * Kumaş Kataloğu ekranı (Fiyat contract §5b, F1-6): üst şerit + "N kumaş · M
 * marka", arama kutusu + "+ Yeni Kumaş", marka çipleri, tablo. Arşivliler
 * görünmez (F7). Seçim kutusu sütunu ve "% zam" şeridi yok (kapsam dışı).
 * Domain state `catalogStore`da; arama metni, marka süzgeci ve form durumu
 * geçici UI durumu olarak burada.
 */
export function CatalogScreen() {
  const allFabrics = useCatalogStore((state) => state.fabrics);
  const [query, setQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>({ kind: 'closed' });
  const [menu, setMenu] = useState<{ fabric: Fabric; anchor: Rect } | null>(null);

  const activeCount = activeFabrics(allFabrics).length;
  const brands = brandsOf(allFabrics);
  // Seçili marka son kumaşıyla birlikte kalktıysa "Tümü"ne düşer.
  const brand = selectedBrand === null ? null : (brands.find((name) => sameName(name, selectedBrand)) ?? null);
  const shown = filterFabricsByBrand(searchFabrics(allFabrics, query), brand);
  const emptyMessage = emptyCatalogMessage(activeCount, shown.length);

  return (
    <View className="flex-1">
      <ScreenTopBar title="Kumaş Kataloğu" subtitle={catalogSummary(allFabrics, 'fabric')} />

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
          accessibilityLabel="Yeni Kumaş"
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
            + Yeni Kumaş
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
        onClose={() => setForm({ kind: 'closed' })}
      />
    </View>
  );
}
