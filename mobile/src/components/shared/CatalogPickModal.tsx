import { useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import {
  catalogCategoryInfo,
  emptyCatalogMessage,
  fabricLabel,
  fabricUnitLabel,
  fabricsInCategory,
  searchFabrics,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog';
import { formatMoney } from '@shared/domain/pricing';
import { FabricFormBox } from '../../screens/catalog/FabricFormBox';
import { useCatalogStore } from '../../store/catalogStore';
import { CATALOG_MODAL_HEIGHT_RATIO, clampWidth, LAYOUT, TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

interface CatalogPickModalProps {
  visible: boolean;
  /** Listelenecek katalog grubu. */
  category: CatalogCategory;
  /** Kutu başlığı (ör. "Aksesuar Kataloğu"). */
  title: string;
  /** Satıra dokununca (ya da "+ Yeni ..." ile kaydedilince) seçilen kayıt; kapatmak çağıranın işi. */
  onPick: (fabric: Fabric) => void;
  onClose: () => void;
}

/**
 * Katalogdan tek kayıt seçtiren kutu (Teslim K5): arama kutusu, kayıt satırları
 * (ad, birim, birim fiyat) ve "+ Yeni ..." (grup sabit; kaydedilen kayıt seçilir).
 * Seçimi ne yapacağı çağıranın işi: aksesuar formu adı/birimi/fiyatı kopyalar,
 * Revize L'de Ek Kalem de aynı kutuyu kullanacak. Gövde yalnız açıkken mount edilir.
 */
export function CatalogPickModal({ visible, category, title, onPick, onClose }: CatalogPickModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible && <CatalogPickBody category={category} title={title} onPick={onPick} onClose={onClose} />}
    </Modal>
  );
}

function CatalogPickBody({ category, title, onPick, onClose }: Omit<CatalogPickModalProps, 'visible'>) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.catalogModal);
  const boxHeight = screenHeight * CATALOG_MODAL_HEIGHT_RATIO;

  const fabrics = useCatalogStore((state) => state.fabrics);
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const info = catalogCategoryInfo(category);
  const activeCount = fabricsInCategory(fabrics, category).length;
  const shown = searchFabrics(fabrics, query, undefined, category);
  const emptyMessage = emptyCatalogMessage(activeCount, shown.length);

  return (
    <View className="flex-1 items-center justify-center bg-black/40">
      <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, height: boxHeight }}>
        <View className="flex-row items-center justify-between gap-3 border-b border-line bg-white px-5 py-3.5">
          <AppText variant="title" className="flex-1 font-sans-bold text-[22px]" numberOfLines={1}>
            {title}
          </AppText>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Kapat"
            className="items-center justify-center rounded-xl border border-line"
            style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
          >
            <MaterialIcons name="close" size={22} className="text-text-secondary" />
          </Pressable>
        </View>

        <View className="flex-row gap-3 px-5 pb-3 pt-4">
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
            onPress={() => setFormOpen(true)}
            accessibilityLabel={info.newLabel}
            className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg px-5"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="body" className="font-sans-bold text-base text-primary">
              + {info.newLabel}
            </AppText>
          </Pressable>
        </View>

        {emptyMessage !== null ? (
          <View className="flex-1 items-center justify-center p-5">
            <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
              {emptyMessage}
            </AppText>
          </View>
        ) : (
          <FlatList
            data={shown}
            keyExtractor={(fabric) => fabric.id}
            contentContainerClassName="px-5 pb-4"
            renderItem={({ item }) => (
              <Pressable
                onPress={() => onPick(item)}
                accessibilityLabel={fabricLabel(item)}
                className="flex-row items-center gap-3 border-b border-line-soft bg-white px-4"
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className="flex-1 font-sans-semibold text-[16px] text-text" numberOfLines={1}>
                  {fabricLabel(item)}
                </AppText>
                <AppText variant="body" className="font-sans-semibold text-[14px] text-text-muted">
                  {fabricUnitLabel(item.unit)}
                </AppText>
                <AppText variant="measurement" className="font-num-semibold text-[16px] text-primary">
                  {item.unitPrice === null ? '—' : formatMoney(item.unitPrice)}
                </AppText>
              </Pressable>
            )}
          />
        )}
      </View>

      <FabricFormBox
        visible={formOpen}
        fabric={null}
        lockedCategory={category}
        onClose={() => setFormOpen(false)}
        onSaved={(fabricId) => {
          const created = useCatalogStore.getState().fabrics.find((candidate) => candidate.id === fabricId);
          if (created !== undefined) onPick(created);
        }}
      />
    </View>
  );
}
