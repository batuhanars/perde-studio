import { useState } from 'react';
import { View } from 'react-native';

import { activeVariantsOf, findPliseKindVariant, isPaidVariant, type ProductVariant } from '@shared/domain/catalog';
import { variantPriceText } from '@shared/domain/pricing';
import { OPTION_LABELS, PLISE_KINDS, type PliseKind } from '@shared/domain/productOptions';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCatalogStore } from '../../../store/catalogStore';
import { ProductVariantFormBox } from '../../catalog/ProductVariantFormBox';
import { ProductChip } from '../measure/product/ProductChip';
import { PhoneButton } from '../PhoneButton';
import { PhoneSubPage } from '../PhoneSubPage';
import { PliseKindSheet } from './PliseKindSheet';
import { SettingsRow } from './SettingsRow';

const diffText = (variant: ProductVariant | undefined) =>
  variant !== undefined && isPaidVariant(variant) ? `+ ${variantPriceText(variant)}` : 'Ücretsiz';

/** Perde türleri: jaluzi listesi perdecinin, plisede altı sabit tür. */
export function VariantTypesPage() {
  const readOnly = useAccountReadOnly();
  const variants = useCatalogStore((state) => state.productVariants);
  const [product, setProduct] = useState<'jaluzi' | 'plise'>('jaluzi');
  const [form, setForm] = useState<{ variant: ProductVariant | null } | null>(null);
  const [kind, setKind] = useState<PliseKind | null>(null);
  const jaluzi = activeVariantsOf(variants, 'jaluzi');

  return (
    <PhoneSubPage
      title="Perde Türleri"
      footer={product === 'jaluzi' && !readOnly ? <PhoneButton label="Tür Ekle" onPress={() => setForm({ variant: null })} /> : undefined}
    >
      <View className="flex-row gap-2">
        <ProductChip label="Jaluzi" on={product === 'jaluzi'} onPress={() => setProduct('jaluzi')} />
        <ProductChip label="Plise" on={product === 'plise'} onPress={() => setProduct('plise')} />
      </View>
      <AppText variant="subtitle">Tür seçilince bu tutar katalog fiyatının üstüne eklenir. Boş bırakılan tür ücretsizdir.</AppText>

      {product === 'jaluzi' && jaluzi.length === 0 && (
        <AppText variant="subtitle">Henüz jaluzi türü yok. Kullandığınız türleri kendi adlarıyla ekleyin.</AppText>
      )}
      <View className="overflow-hidden rounded-[14px]">
        {product === 'jaluzi'
          ? jaluzi.map((variant) => (
              <SettingsRow
                key={variant.id}
                label={variant.name}
                value={diffText(variant)}
                onPress={readOnly ? undefined : () => setForm({ variant })}
              />
            ))
          : PLISE_KINDS.map((option) => (
              <SettingsRow
                key={option}
                label={OPTION_LABELS.pliseKind[option]}
                value={diffText(findPliseKindVariant(variants, option))}
                onPress={readOnly ? undefined : () => setKind(option)}
              />
            ))}
      </View>

      <ProductVariantFormBox visible={form !== null} productType="jaluzi" variant={form?.variant ?? null} removable onClose={() => setForm(null)} />
      {kind !== null && <PliseKindSheet kind={kind} onClose={() => setKind(null)} />}
    </PhoneSubPage>
  );
}
