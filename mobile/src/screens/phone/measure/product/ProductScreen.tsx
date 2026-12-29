import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatPleatRatio } from '@shared/domain/catalog';
import { activePleatChoices, pricingVariantChips } from '@shared/domain/pricingPanel';
import { pricingRowModel } from '@shared/domain/pricingRowModel';
import { secondStepOf } from '@shared/domain/pricingSteps';
import {
  initialProductSection,
  productAmountText,
  productSectionAfterFabric,
  type ProductSectionKey,
} from '@shared/domain/quickProductPage';
import type { ProductField } from '@shared/domain/quickProducts';
import { useKeyboardReveal } from '../../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../../components/ui/AppText';
import { MaterialIcons } from '../../../../components/ui/Icon';
import { useCatalogStore } from '../../../../store/catalogStore';
import { useMeasurementStore } from '../../../../store/measurementStore';
import { TOUCH, withBottomInset } from '../../../../theme/layout';
import { PhoneButton } from '../../PhoneButton';
import { KeypadPanel } from '../KeypadPanel';
import { NoticeBar } from '../NoticeBar';
import type { useQuickMeasure } from '../useQuickMeasure';
import { CatalogPage } from './CatalogPage';
import { PriceSection } from './PriceSection';
import { ProductChip } from './ProductChip';
import { ProductExtras } from './ProductExtras';
import { ProductSection } from './ProductSection';
import { SizeSection } from './SizeSection';
import { type ProductPlace, useQuickProduct } from './useQuickProduct';

interface ProductScreenProps {
  quick: ReturnType<typeof useQuickMeasure>;
  place: ProductPlace;
  layerId: string;
  readOnly: boolean;
  /** Ürün sayfasından pencereye. */
  onClose: () => void;
  /** Yeni eklenen ürünün sayfası. */
  onOpen: (layerId: string) => void;
}

const FIELD_LABELS: Record<ProductField, string> = {
  width: 'Genişlik',
  height: 'Yükseklik',
  quantity: 'Miktar',
  price: 'Birim fiyat',
};

const store = () => useMeasurementStore.getState();

function HeaderButton({ label, icon, onPress }: { label: string; icon: 'arrow-back' | 'delete'; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border border-line bg-white"
      style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
    >
      <MaterialIcons name={icon} size={22} className="text-text-secondary" />
    </Pressable>
  );
}

/** Ürün sayfası: ölçü, kumaş ya da model, pile ya da tür, fiyat, ek kalemler, seçenekler. En çok bir bölüm açıktır. */
export function ProductScreen({ quick, place, layerId, readOnly, onClose, onOpen }: ProductScreenProps) {
  const { bottom } = useSafeAreaInsets();
  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const variants = useCatalogStore((state) => state.productVariants);
  const item = useQuickProduct(place, layerId, readOnly);
  const { row, main, layer, parts, keypad, peerCount } = item;
  const { win } = place;
  const active = keypad.session.target;

  const [section, setSection] = useState<ProductSectionKey | null>(() => initialProductSection(row, layer));
  const [choosing, setChoosing] = useState(false);
  const toggle = (next: ProductSectionKey) => {
    keypad.close();
    setSection((current) => (current === next ? null : next));
  };

  const { keyboardHeight, scrollProps, revealNode } = useKeyboardReveal();
  const activeRef = useRef<View>(null);
  const revealActive = useCallback(() => requestAnimationFrame(() => revealNode(activeRef.current)), [revealNode]);
  useEffect(() => {
    if (active !== null) revealActive();
  }, [active, revealActive]);

  // Android geri tuşu sırayla kapatır: tuş takımı, katalog, ürün sayfası.
  const back = useRef(onClose);
  back.current = active !== null ? keypad.close : choosing ? () => setChoosing(false) : onClose;
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        back.current();
        return true;
      });
      return () => subscription.remove();
    }, [])
  );
  // Başka ekran öne gelmeden önce yazılan sayı kaydedilir.
  const closeRef = useRef(keypad.close);
  closeRef.current = keypad.close;
  useFocusEffect(useCallback(() => () => closeRef.current(), []));

  const usesFabric = main.type === 'tul' || main.type === 'fon' || main.type === 'guneslik';
  const second = secondStepOf(layer);
  const fabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId) ?? null;
  const fabricName = pricingRowModel(layer, fabrics, pleatTypes, variants).fabricName;
  const pleats = activePleatChoices(pleatTypes);
  const variantChips = pricingVariantChips(layer, variants);
  const pleatName =
    pleatTypes.find((pleat) => pleat.id === layer.pricing.pleatTypeId)?.name ??
    (layer.type === 'guneslik' ? 'İsteğe bağlı' : 'Seçilmedi');
  const variantName = variantChips.find((variant) => variant.id === layer.pricing.variantId)?.name ?? 'İsteğe bağlı';

  function pickFabric(fabricId: string | null) {
    store().setLayerFabric(win.id, layer.id, fabricId);
    if (fabricId !== null) setSection(productSectionAfterFabric(layer));
    setChoosing(false);
  }

  function pickPleat(id: string) {
    keypad.close();
    const next = layer.pricing.pleatTypeId === id ? null : id;
    store().setLayerPleat(win.id, layer.id, next);
    if (next !== null) setSection('price');
  }

  function applyToPeers() {
    keypad.close();
    const { count, roomIds } = store().applyPricingInJob(layer.id);
    if (count > 0) quick.offerRoomsUndo(`${count} ürüne uygulandı`, roomIds);
  }

  function addAnother(chipKey: string) {
    keypad.close();
    const added = quick.addProduct(win.id, chipKey);
    if (added !== null) onOpen(added);
  }

  function remove() {
    keypad.discard();
    store().removeProductLayer(win.id, main.id);
    quick.notify(`${row.label} silindi`, true);
    onClose();
  }

  const heading = !choosing ? row.label : usesFabric ? 'Kumaş Seç' : 'Model Seç';
  const fieldLabel = active === null ? '' : active === 'width' && item.sizes.height === null ? 'Uzunluk' : FIELD_LABELS[active];
  const notice = quick.notice;

  return (
    <View className="flex-1 bg-surface">
      <View className="flex-row items-center gap-2 border-b border-line bg-white px-3 py-2">
        <HeaderButton label="Geri" icon="arrow-back" onPress={() => (choosing ? setChoosing(false) : onClose())} />
        <View className="flex-1">
          <AppText className="font-sans-bold text-[19px]">{heading}</AppText>
          <AppText variant="subtitle">{choosing ? row.label : `${place.room.name}, Pencere ${place.number}`}</AppText>
        </View>
        {!choosing && !readOnly && <HeaderButton label={`${row.label}, sil`} icon="delete" onPress={remove} />}
      </View>

      {choosing ? (
        <CatalogPage layer={layer} readOnly={readOnly} onPick={pickFabric} />
      ) : (
        <>
          <View className="flex-1" style={{ paddingBottom: keyboardHeight }}>
            <ScrollView
              {...scrollProps}
              onLayout={() => {
                scrollProps.onLayout();
                revealActive();
              }}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }}
            >
              <SizeSection
                item={item}
                place={place}
                readOnly={readOnly}
                open={section === 'size'}
                onToggle={() => toggle('size')}
                activeRef={activeRef}
              />

              {parts.length > 0 && (
                <View className="flex-row gap-2 pt-3">
                  {parts.map((part) => (
                    <View key={part.id} className="flex-1">
                      <ProductChip label={part.label} on={part.id === layer.id} onPress={() => item.selectPart(part.id)} />
                    </View>
                  ))}
                </View>
              )}

              <ProductSection
                link
                title={usesFabric ? 'Kumaş' : 'Model'}
                summary={fabricName ?? 'Seçilmedi'}
                onToggle={() => {
                  keypad.close();
                  setChoosing(true);
                }}
              />

              {second === 'variant' && (
                <ProductSection title="Tür" summary={variantName} open={section === 'variant'} onToggle={() => toggle('variant')}>
                  {variantChips.length === 0 && <AppText variant="subtitle">Ayarlar&apos;da tür yok.</AppText>}
                  <View className="flex-row flex-wrap gap-2">
                    {variantChips.map((variant) => {
                      const on = variant.id === layer.pricing.variantId;
                      return (
                        <ProductChip
                          key={variant.id}
                          label={variant.name}
                          on={on}
                          disabled={readOnly}
                          onPress={() => store().setLayerVariant(win.id, layer.id, on ? null : variant.id)}
                        />
                      );
                    })}
                  </View>
                </ProductSection>
              )}

              {second === 'pleat' && (
                <ProductSection title="Pile" summary={pleatName} open={section === 'pleat'} onToggle={() => toggle('pleat')}>
                  {pleats.length === 0 && (
                    <AppText variant="subtitle">Ayarlar&apos;da pile türü yok. Miktarı kendiniz yazabilirsiniz.</AppText>
                  )}
                  <View className="flex-row flex-wrap gap-2">
                    {pleats.map((pleat) => (
                      <ProductChip
                        key={pleat.id}
                        label={`${pleat.name} ${formatPleatRatio(pleat.ratio)}`}
                        on={pleat.id === layer.pricing.pleatTypeId}
                        disabled={readOnly}
                        onPress={() => pickPleat(pleat.id)}
                      />
                    ))}
                  </View>
                </ProductSection>
              )}

              <PriceSection
                item={item}
                windowId={win.id}
                fabric={fabric}
                readOnly={readOnly}
                open={section === 'price'}
                onToggle={() => toggle('price')}
                activeRef={activeRef}
              />

              <ProductExtras
                win={win}
                main={main}
                layer={layer}
                readOnly={readOnly}
                section={section}
                onToggle={toggle}
                onFocusText={keypad.close}
                onAnother={addAnother}
              />

              {peerCount > 0 && (
                <View className="gap-1.5 pt-4">
                  <PhoneButton
                    tone="outline"
                    label={main.type === 'fon' ? `Diğer ${peerCount} fona da uygula` : `Diğer ${peerCount} ürüne de uygula`}
                    onPress={applyToPeers}
                  />
                  <AppText variant="subtitle">
                    {usesFabric
                      ? 'Kumaş, pile ve birim fiyat bu işteki aynı türden ürünlere yazılır.'
                      : 'Model ve birim fiyat bu işteki aynı türden ürünlere yazılır.'}
                  </AppText>
                </View>
              )}
            </ScrollView>
          </View>

          {notice !== null && <NoticeBar message={notice.message} onUndo={notice.undo} bottomInset={0} />}
          {active !== null ? (
            <KeypadPanel
              title={`${row.label}: ${fieldLabel}`}
              onClose={keypad.close}
              onKey={keypad.press}
              onSkip={item.skip}
              onNext={item.next}
            />
          ) : (
            <View
              className="flex-row items-center gap-3 border-t border-line bg-white px-4 pt-2"
              style={{ paddingBottom: withBottomInset(8, bottom) }}
            >
              <View className="flex-1">
                <AppText variant="subtitle">Tutar</AppText>
                <AppText className="font-num-bold text-[22px]">{productAmountText(row.layers)}</AppText>
              </View>
              <PhoneButton label="Tamam" onPress={onClose} />
            </View>
          )}
        </>
      )}
    </View>
  );
}
