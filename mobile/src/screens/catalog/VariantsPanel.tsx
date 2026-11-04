import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { ActionMenu } from '../../components/shared/ActionMenu';
import { BrandWatermark } from '../../components/shared/BrandWatermark';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { activeVariantsOf, NEW_VARIANT_LABEL, type ProductVariant } from '../../domain/catalog';
import { variantPriceText } from '../../domain/pricing';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ProductVariantFormBox } from './ProductVariantFormBox';

/** Bu turda türü olan tek ürün: jaluzi (Revize V2). Seçici gösterilmez, model (`productType`) açık kalır. */
const VARIANT_PRODUCT = 'jaluzi';

type FormState = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; variant: ProductVariant };

function VariantRow({ variant, onPress, onOpenMenu }: { variant: ProductVariant; onPress: () => void; onOpenMenu: (anchor: Rect) => void }) {
  const moreRef = useRef<View>(null);
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={variant.name}
      className="flex-row items-center gap-3 border-b border-line-softer px-[18px]"
      style={{ minHeight: 64 }}
    >
      <AppText variant="body" className="flex-1 font-sans-bold text-[16.5px]" numberOfLines={1}>
        {variant.name}
      </AppText>
      <AppText
        variant="measurement"
        className={variant.unitPrice === null ? 'font-num-medium text-[16px] text-text-label' : 'font-num-bold text-[20px]'}
        numberOfLines={1}
      >
        {variantPriceText(variant)}
      </AppText>
      <Pressable
        ref={moreRef}
        onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
        accessibilityLabel={`${variant.name} seçenekleri`}
        className="items-center justify-center rounded-full"
        style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
      >
        <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
      </Pressable>
    </Pressable>
  );
}

/**
 * Katalog "Türler" sekmesi (Teslim Revize V2): perde türlerinin düz listesi (ad + m² fiyatı), ⋮ Düzenle / Kaldır,
 * "+ Yeni Tür". Kaldır = arşiv (kullanan satır bozulmaz, F7), onaylı. Arşivliler listelenmez. Hazır tür yok.
 * Türün fiyatını değiştirmek mevcut satırların kopyalanmış fiyatını değiştirmez (F5).
 */
export function VariantsPanel() {
  const allVariants = useCatalogStore((state) => state.productVariants);
  const archiveProductVariant = useCatalogStore((state) => state.archiveProductVariant);
  const variants = activeVariantsOf(allVariants, VARIANT_PRODUCT);

  const [form, setForm] = useState<FormState>({ kind: 'closed' });
  const [menu, setMenu] = useState<{ variant: ProductVariant; anchor: Rect } | null>(null);

  function confirmRemove(variant: ProductVariant) {
    Alert.alert('Tür kaldırılsın mı?', `${variant.name} listeden kalkar. Önceki siparişlerde adı görünmeye devam eder.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => archiveProductVariant(variant.id) },
    ]);
  }

  return (
    <View className="flex-1">
      <View className="flex-row justify-end px-6 pb-3 pt-5">
        <Pressable
          onPress={() => setForm({ kind: 'new' })}
          accessibilityLabel={NEW_VARIANT_LABEL}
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
            + {NEW_VARIANT_LABEL}
          </AppText>
        </Pressable>
      </View>

      {variants.length === 0 ? (
        <BrandWatermark>
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Henüz tür eklenmedi. Jaluzide seçilir ve fiyatı satıra yazılır.
          </AppText>
        </BrandWatermark>
      ) : (
        <View className="mx-6 mb-5 shrink overflow-hidden rounded-[14px] border border-line-softer bg-white">
          <ScrollView style={{ flexGrow: 0 }}>
            {variants.map((variant) => (
              <VariantRow
                key={variant.id}
                variant={variant}
                onPress={() => setForm({ kind: 'edit', variant })}
                onOpenMenu={(anchor) => setMenu({ variant, anchor })}
              />
            ))}
          </ScrollView>
        </View>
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
                setForm({ kind: 'edit', variant: menu.variant });
              },
            },
            {
              label: 'Kaldır',
              icon: 'delete',
              danger: true,
              onPress: () => {
                setMenu(null);
                confirmRemove(menu.variant);
              },
            },
          ]}
          onClose={() => setMenu(null)}
        />
      )}

      <ProductVariantFormBox
        visible={form.kind !== 'closed'}
        productType={VARIANT_PRODUCT}
        variant={form.kind === 'edit' ? form.variant : null}
        onClose={() => setForm({ kind: 'closed' })}
      />
    </View>
  );
}
