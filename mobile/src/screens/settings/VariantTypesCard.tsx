import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { MESSAGES } from '../../lib/messages';
import { withCatalogMessage } from '../../store/actionMessages';
import { placeholder } from '../../lib/placeholder';
import { ActionMenu } from '../../components/shared/ActionMenu';
import type { Rect } from '../../components/shared/keypadPosition';
import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import {
  activeVariantsOf,
  FREE_LIST_VARIANT_TYPES,
  VARIANT_PRODUCT_TYPES,
  fabricUnitLabel,
  findPliseKindVariant,
  priceToText,
  UNIT_DISPLAY_ORDER,
  type ProductVariant,
} from '@shared/domain/catalog';
import { OPTION_LABELS, PLISE_KINDS, type PliseKind } from '@shared/domain/productOptions';
import { productTypeLabel } from '@shared/domain/productTypes';
import type { FabricUnit, ProductType } from '@shared/domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { ProductVariantFormBox } from '../catalog/ProductVariantFormBox';
import { savePliseKindRow, saveFreeListVariantRow, type RowSaveResult } from './variantRowSave';

/** Birim etiketi sütununun ekran genişliğine oranı. */
const UNIT_LABEL_WIDTH_RATIO = 0.08;

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-3 font-sans text-base text-text';

interface UnitChipsProps {
  unit: FabricUnit;
  onSelect: (unit: FabricUnit) => void;
  label: string;
}

/** Birim seçimi: üç bitişik düğme (mt / m² / adet); satırın içinde, sabit genişlik yok. */
function UnitChips({ unit, onSelect, label }: UnitChipsProps) {
  return (
    <View className="flex-row gap-1 rounded-xl border border-line-soft bg-surface-alt p-1" accessibilityRole="radiogroup">
      {UNIT_DISPLAY_ORDER.map((option) => {
        const selected = option === unit;
        return (
          <Pressable
            key={option}
            onPress={() => onSelect(option)}
            accessibilityLabel={`${label} birimi ${fabricUnitLabel(option)}`}
            accessibilityState={{ selected }}
            className={`items-center justify-center rounded-[9px] px-3 ${selected ? 'bg-white' : ''}`}
            style={{ minHeight: TOUCH.rowMin - 8, minWidth: TOUCH.rowMin }}
          >
            <AppText variant="body" className={`font-sans-bold text-[15px] ${selected ? 'text-primary' : 'text-text-secondary'}`}>
              {fabricUnitLabel(option)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

interface VariantRowProps {
  /** Satırın kimliği (hata/etiket için). */
  label: string;
  /** Jaluzide ad düzenlenir; plisede sabit yazı. */
  editableName: boolean;
  name: string;
  unit: FabricUnit;
  unitPrice: number | null;
  onSave: (name: string, priceText: string, unit: FabricUnit) => RowSaveResult;
  onOpenMenu?: (anchor: Rect) => void;
}

/**
 * Tek tür satırı (AN/13): Ad · Birim · Tutar. Kaydetme anı: tutar ve ad alanından çıkınca (odak kaybı) ve birim seçilince.
 * Geçersiz giriş kaydedilmez: hata satırın altında kalır, alan yazıldığı gibi durur. Tutar boş = ücretsiz.
 */
function VariantRow({ label, editableName, name, unit, unitPrice, onSave, onOpenMenu }: VariantRowProps) {
  const moreRef = useRef<View>(null);
  // Birim etiketi sütunu ekran genişliğine oranlı sabit: "TL / mt" ile "TL / adet" tutar kutusunu farklı daraltmasın (AN6/30b).
  const unitLabelWidth = useWindowDimensions().width * UNIT_LABEL_WIDTH_RATIO;
  const [nameDraft, setNameDraft] = useState(name);
  const [priceDraft, setPriceDraft] = useState(priceToText(unitPrice));
  const [error, setError] = useState<string | null>(null);

  // Depodaki değer dışarıdan değişirse (başka yoldan düzenleme, geri yükleme) taslak ona döner.
  useEffect(() => {
    setNameDraft(name);
    setPriceDraft(priceToText(unitPrice));
    setError(null);
  }, [name, unitPrice]);

  function commit(nextName: string, nextPrice: string, nextUnit: FabricUnit) {
    const result = onSave(nextName, nextPrice, nextUnit);
    setError(result.ok ? null : result.error);
  }

  return (
    <View className="gap-1.5 rounded-xl border border-line-softer px-3 py-2">
      <View className="flex-row flex-wrap items-center gap-3">
        <View style={{ flexGrow: 1, flexBasis: '30%' }}>
          {editableName ? (
            <TextInput
              allowFontScaling={false}
              value={nameDraft}
              onChangeText={(text) => {
                setNameDraft(text);
                setError(null);
              }}
              onEndEditing={() => commit(nameDraft, priceDraft, unit)}
              autoCapitalize="words"
              accessibilityLabel={`${label} adı`}
              {...placeholder('Tür adı')}
              className={FIELD_CLASS}
              style={{ height: TOUCH.fieldHeight }}
            />
          ) : (
            <AppText variant="body" className="font-sans-bold text-[16.5px]" numberOfLines={1}>
              {name}
            </AppText>
          )}
        </View>
        <UnitChips unit={unit} onSelect={(next) => commit(nameDraft, priceDraft, next)} label={label} />
        <View className="flex-row items-center gap-2" style={{ flexGrow: 1, flexBasis: '20%' }}>
          <TextInput
            allowFontScaling={false}
            value={priceDraft}
            onChangeText={(text) => {
              setPriceDraft(text);
              setError(null);
            }}
            onEndEditing={() => commit(nameDraft, priceDraft, unit)}
            keyboardType="decimal-pad"
            placeholder="Ücretsiz"
            placeholderTextColor="#8B999B"
            accessibilityLabel={`${label} tutarı`}
            className={`${FIELD_CLASS} flex-1`}
            style={{ height: TOUCH.fieldHeight }}
          />
          <View style={{ width: unitLabelWidth }}>
            <AppText variant="body" className="font-sans-semibold text-[14.5px] text-text-muted" numberOfLines={1}>
              {`TL / ${fabricUnitLabel(unit)}`}
            </AppText>
          </View>
        </View>
        {onOpenMenu !== undefined && (
          <Pressable
            ref={moreRef}
            onPress={() => moreRef.current?.measureInWindow((x, y, width, height) => onOpenMenu({ x, y, width, height }))}
            accessibilityLabel={`${label} seçenekleri`}
            className="items-center justify-center rounded-full"
            style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
          >
            <MaterialIcons name="more-vert" size={20} className="text-text-muted" />
          </Pressable>
        )}
      </View>
      {error !== null && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
          {error}
        </AppText>
      )}
    </View>
  );
}

/** Serbest listeli ürünün satırları (perdecinin listesi); ürün tipinden bağımsız. */
function FreeListRows({ productType }: { productType: ProductType }) {
  const allVariants = useCatalogStore((state) => state.productVariants);
  const archiveProductVariant = useCatalogStore((state) => state.archiveProductVariant);
  // Jaluzi sırası: en yeni üstte (pile türü ve müşteri listesiyle aynı kural).
  const variants = activeVariantsOf(allVariants, productType);
  const [formOpen, setFormOpen] = useState(false);
  const [menu, setMenu] = useState<{ variant: ProductVariant; anchor: Rect } | null>(null);

  function confirmRemove(variant: ProductVariant) {
    Alert.alert('Tür kaldırılsın mı?', `${variant.name} listeden kalkar. Önceki işlerde adı görünmeye devam eder.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kaldır', style: 'destructive', onPress: () => withCatalogMessage('productVariants', MESSAGES.variantDeleted, () => archiveProductVariant(variant.id)) },
    ]);
  }

  return (
    <>
      {variants.length === 0 && (
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Henüz tür eklenmedi. Tür seçilince tutarı katalog fiyatının üstüne ayrı kalem olarak eklenir.
        </AppText>
      )}
      {variants.map((variant) => (
        <VariantRow
          key={variant.id}
          label={variant.name}
          editableName
          name={variant.name}
          unit={variant.unit}
          unitPrice={variant.unitPrice}
          onSave={(name, priceText, unit) => saveFreeListVariantRow(variant, name, priceText, unit)}
          onOpenMenu={(anchor) => setMenu({ variant, anchor })}
        />
      ))}

      <Pressable
        onPress={() => setFormOpen(true)}
        accessibilityLabel="Tür Ekle"
        className="items-center justify-center rounded-xl border-2 border-dashed border-add-border bg-add-bg"
        style={{ height: TOUCH.fieldHeight }}
      >
        <AppText variant="body" className="font-sans-bold text-[17px] text-primary-dark">
          + Tür Ekle
        </AppText>
      </Pressable>

      {menu !== null && (
        <ActionMenu
          anchorRect={menu.anchor}
          rows={[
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

      <ProductVariantFormBox visible={formOpen} productType={productType} variant={null} onClose={() => setFormOpen(false)} />
    </>
  );
}

function PliseKindRow({ kind }: { kind: PliseKind }) {
  const variants = useCatalogStore((state) => state.productVariants);
  // Satırı olmayan tür: birim m², tutar boş = ücretsiz. Satır, ilk birim/tutar girişinde oluşur.
  const row = findPliseKindVariant(variants, kind);
  return (
    <VariantRow
      label={OPTION_LABELS.pliseKind[kind]}
      editableName={false}
      name={OPTION_LABELS.pliseKind[kind]}
      unit={row?.unit ?? 'm2'}
      unitPrice={row?.unitPrice ?? null}
      onSave={(_name, priceText, unit) => savePliseKindRow(kind, priceText, unit)}
    />
  );
}

/**
 * Ayarlar → "Türler" kartı (Teslim Revize AN/13): üstte ürün seçimi (Jaluzi | Plise), altında tek tablo, satır başına Ad ·
 * Birim · Tutar. Tutar tür seçilince katalog fiyatının ÜSTÜNE eklenen farktır (ayrı ek kalem). Jaluzide tür listesi perdecinin
 * (ekler, adlandırır, kaldırır = arşiv); plisede liste koddan gelir (tür çizimi belirler), perdeci yalnız birim ve tutar girer.
 */
export function VariantTypesCard() {
  const [product, setProduct] = useState<ProductType>(VARIANT_PRODUCT_TYPES[0]);
  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Türler
      </AppText>

      <View className="flex-row gap-1 self-start rounded-xl border border-line-soft bg-surface-alt p-1" accessibilityRole="tablist">
        {VARIANT_PRODUCT_TYPES.map((type) => {
          const option = { id: type, label: productTypeLabel(type) };
          const active = option.id === product;
          return (
            <Pressable
              key={option.id}
              onPress={() => setProduct(option.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.label}
              className={`items-center justify-center rounded-[9px] px-[18px] ${active ? 'bg-white' : ''}`}
              style={{ minHeight: TOUCH.buttonMin - 8 }}
            >
              <AppText variant="body" className={`font-sans-bold text-[15.5px] ${active ? 'text-primary' : 'text-text-secondary'}`}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <AppText variant="subtitle" className="text-[13.5px]">
        Tutar katalog fiyatına eklenen farktır; boş bırakılan tür ücretsizdir.
      </AppText>

      {FREE_LIST_VARIANT_TYPES.includes(product) ? <FreeListRows productType={product} /> : PLISE_KINDS.map((kind) => <PliseKindRow key={kind} kind={kind} />)}
    </View>
  );
}
