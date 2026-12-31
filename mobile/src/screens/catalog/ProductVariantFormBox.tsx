import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { FormModal } from '../../components/shared/FormModal';
import { FormRemoveButton } from '../../components/shared/FormRemoveButton';
import { confirmRemoveVariant } from '../settings/confirmRemoveCatalogType';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { fabricUnitLabel, priceToText, UNIT_DISPLAY_ORDER, validateProductVariant, type ProductVariant } from '@shared/domain/catalog';
import type { FabricUnit, ProductType } from '@shared/domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface ProductVariantFormBoxProps {
  visible: boolean;
  /** Ürün tipi (bu turda jaluzi); düzenlemede kaydın kendi tipi kazanır. */
  productType: ProductType;
  /** Verilirse düzenleme kipi; yoksa yeni tür. */
  variant: ProductVariant | null;
  onClose: () => void;
  /** Kaydedilince yeni/güncellenen türün id'si (Fiyat penceresi seçili getirmek için kullanır). */
  onSaved?: (variantId: string) => void;
  /** Düzenlemede formun içinde "Kaldır" çıkar (telefonda satır menüsü yok). */
  removable?: boolean;
}

/**
 * Perde türü ekle/düzenle formu (Teslim Revize V2, AG): Ad (zorunlu, serbest) → Birim çipleri (mt, m², adet; yeni türde
 * m² seçili) → Fiyat (TL / seçili birim, boş olabilir).
 * Kaydet'e basınca `validateProductVariant` çalışır; hata metni alanların altında görünür, kullanıcı yazmaya
 * başlayınca kalkar. Fiyat `parseNum`dan geçer (virgül kabul, `Number()` yok). Hazır tür yok, hepsini perdeci girer.
 */
export function ProductVariantFormBox({ visible, productType, variant, onClose, onSaved, removable = false }: ProductVariantFormBoxProps) {
  const addProductVariant = useCatalogStore((state) => state.addProductVariant);
  const updateProductVariant = useCatalogStore((state) => state.updateProductVariant);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FabricUnit>('m2');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chain = useFieldChain(2);

  // Kutu her açıldığında alanlar kipe göre doldurulur; bağımlılık bilerek `variant?.id`.
  useEffect(() => {
    if (!visible) return;
    setName(variant?.name ?? '');
    setUnit(variant?.unit ?? 'm2');
    setPriceText(priceToText(variant?.unitPrice ?? null));
    setError(null);
  }, [visible, variant?.id]);

  function handleSave() {
    const existing = useCatalogStore.getState().productVariants;
    const type = variant?.productType ?? productType;
    const result = validateProductVariant(name, priceText, type, existing, variant?.id, unit);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    let savedId: string | null;
    if (variant !== null) {
      const update = () => updateProductVariant(variant.id, name, priceText, unit);
      savedId = withCatalogMessage('productVariants', MESSAGES.variantSaved, update) ? variant.id : null;
    } else {
      savedId = withCatalogMessage('productVariants', MESSAGES.variantAdded, () => addProductVariant(type, name, priceText, unit));
    }
    if (savedId === null) return;
    onSaved?.(savedId);
    onClose();
  }

  return (
    <FormModal
      visible={visible}
      title={variant !== null ? 'Türü Düzenle' : 'Yeni Tür'}
      onClose={onClose}
      onSave={handleSave}
      canSave={name.trim() !== ''}
    >
      <View className="gap-1.5">
        <AppText variant="label">Ad *</AppText>
        <TextInput
          allowFontScaling={false}
          {...chain.field(0)}
          value={name}
          accessibilityLabel="Tür adı"
          {...placeholder('Tür adı')}
          autoCapitalize="words"
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Birim</AppText>
        <View className="flex-row gap-3">
          {UNIT_DISPLAY_ORDER.map((option) => {
            const selected = option === unit;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  setUnit(option);
                  setError(null);
                }}
                accessibilityLabel={fabricUnitLabel(option)}
                accessibilityState={{ selected }}
                className={
                  selected
                    ? 'flex-1 items-center justify-center rounded-xl bg-primary'
                    : 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white'
                }
                style={{ height: TOUCH.fieldHeight }}
              >
                <AppText variant="body" className={selected ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text'}>
                  {fabricUnitLabel(option)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-1.5">
        <AppText variant="label">{`Tür farkı (TL / ${fabricUnitLabel(unit)})`}</AppText>
        <TextInput
          allowFontScaling={false}
          {...chain.field(1)}
          value={priceText}
          onChangeText={(text) => {
            setPriceText(text);
            setError(null);
          }}
          keyboardType="decimal-pad"
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
      </View>

      {error !== null && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
          {error}
        </AppText>
      )}

      {removable && variant !== null && <FormRemoveButton onPress={() => confirmRemoveVariant(variant, onClose)} />}
    </FormModal>
  );
}
