import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import {
  buildFabricInput,
  CATALOG_CATEGORIES,
  catalogCategoryInfo,
  DUPLICATE_FABRIC_ERROR,
  UNIT_DISPLAY_ORDER,
  findDuplicateFabric,
  fabricUnitLabel,
  moneyTextError,
  priceToText,
  type CatalogCategory,
  type Fabric,
} from '@shared/domain/catalog';
import type { FabricUnit } from '@shared/domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { normalizeOptionalText } from '@shared/lib/text';
import { TOUCH } from '../../theme/layout';

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface FabricFormBoxProps {
  visible: boolean;
  /** Verilirse düzenleme kipi (alanlar dolu); yoksa yeni kumaş. */
  fabric: Fabric | null;
  onClose: () => void;
  /** Kaydedilince yeni/güncellenen kumaşın id'si (Kumaş ve Fiyat penceresi P3'te seçili getirmek için kullanır). */
  onSaved?: (fabricId: string) => void;
  /** Yeni kayıtta açılışta seçili grup (katalogda seçili sekme); düzenlemede kaydın grubu kazanır. Verilmezse Kumaş. */
  initialCategory?: CatalogCategory;
  /**
   * Verilirse grup çipleri görünmez, grup sabit (Teslim K3): fiyat penceresinden açılan
   * kayıt ürünün katalogunda kalır, böylece eklenir eklenmez seçilebilir.
   */
  lockedCategory?: CatalogCategory;
  /**
   * Verilirse birim çipi yalnız bu birimi gösterir ve o seçilidir. Yalnız rustik için verilir
   * (I2: rustikte mt kaydı); diğer ürünlerde (Teslim Revize R2) verilmez, birim seçilebilir:
   * ölçü ekranındaki form katalog ekranıyla aynıdır.
   */
  lockedUnit?: FabricUnit;
  /** Yeni kayıt başlığı grubun `newLabel`ı yerine bunu kullanır (rustikten açılınca "Yeni Rustik", I2). */
  newLabelOverride?: string;
}

/**
 * Katalog kaydı ekle/düzenle formu (Fiyat contract §5b; Teslim K2): Katalog
 * (beş grup çipi), Marka*, Model*, Renk, Birim (gruba göre çipler), Birim Fiyat
 * (TL, `parseNum`, boş olabilir). Yıldızlılar boşken (ya
 * da fiyat ayrıştırılamıyorsa) Kaydet pasif. Kaldırma burada yok; tek yol satırdaki ⋮ menüsü.
 */
export function FabricFormBox({
  visible,
  fabric,
  initialCategory = 'fabric',
  lockedCategory,
  lockedUnit,
  newLabelOverride,
  onClose,
  onSaved,
}: FabricFormBoxProps) {
  const addFabric = useCatalogStore((state) => state.addFabric);
  const updateFabric = useCatalogStore((state) => state.updateFabric);

  const [category, setCategory] = useState<CatalogCategory>(lockedCategory ?? fabric?.category ?? initialCategory);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [unit, setUnit] = useState<FabricUnit>('mt');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const chain = useFieldChain(4);

  // Kutu her açıldığında alanlar kipe göre doldurulur; bağımlılık bilerek
  // `fabric?.id` (açıkken store güncellenirse taslağın üstüne yazılmaz).
  useEffect(() => {
    if (!visible) return;
    const openCategory = lockedCategory ?? fabric?.category ?? initialCategory;
    setCategory(openCategory);
    setBrand(fabric?.brand ?? '');
    setModel(fabric?.model ?? '');
    setColor(fabric?.color ?? '');
    setUnit(lockedUnit ?? fabric?.unit ?? catalogCategoryInfo(openCategory).defaultUnit);
    setPriceText(priceToText(fabric?.unitPrice ?? null));
    setError(null);
  }, [visible, fabric?.id]);

  const info = catalogCategoryInfo(category);
  // Düzenlenen kaydın birimi grupta izinli değilse çiplere eklenir, kayıt bozulmaz.
  const unitOptions: readonly FabricUnit[] =
    lockedUnit !== undefined
      ? [lockedUnit]
      : fabric !== null && !info.allowedUnits.includes(fabric.unit)
        ? UNIT_DISPLAY_ORDER.filter((u) => u === fabric.unit || info.allowedUnits.includes(u))
        : info.allowedUnits;

  function selectCategory(next: CatalogCategory) {
    setCategory(next);
    // Grup değişince birim izinli değilse izinlinin ilkine düşer (düzenlenen kaydın kendi birimi hariç).
    const nextInfo = catalogCategoryInfo(next);
    if (lockedUnit === undefined && !nextInfo.allowedUnits.includes(unit) && !(fabric !== null && unit === fabric.unit)) setUnit(nextInfo.defaultUnit);
    setError(null);
  }

  const built = buildFabricInput({ category, brand, model, color, unit, priceText });

  function handleSave() {
    if (!built.ok) return;
    const duplicate = findDuplicateFabric(
      useCatalogStore.getState().fabrics,
      { category: built.input.category, brand: built.input.brand, model: built.input.model, color: normalizeOptionalText(built.input.color), unit: built.input.unit },
      fabric?.id
    );
    if (duplicate !== undefined) {
      setError(DUPLICATE_FABRIC_ERROR); // form açık kalır, kayıt oluşmaz (Fiyat Düzeltme D3)
      return;
    }
    if (fabric !== null) {
      if (!updateFabric(fabric.id, built.input)) return;
      onSaved?.(fabric.id);
    } else {
      const id = addFabric(built.input);
      if (id === null) return;
      onSaved?.(id);
    }
    onClose();
  }

  return (
    <FormModal
      visible={visible}
      title={fabric !== null ? 'Kaydı Düzenle' : (newLabelOverride ?? info.newLabel)}
      onClose={onClose}
      onSave={handleSave}
      canSave={built.ok}
    >
      {lockedCategory === undefined && (
        <View className="gap-1.5">
          <AppText variant="label">Katalog</AppText>
          <View className="flex-row flex-wrap gap-2">
            {CATALOG_CATEGORIES.map((option) => {
              const selected = option.category === category;
              return (
                <Pressable
                  key={option.category}
                  onPress={() => selectCategory(option.category)}
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  className={
                    selected
                      ? 'flex-grow items-center justify-center rounded-xl bg-primary px-3'
                      : 'flex-grow items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-3'
                  }
                  style={{ height: TOUCH.fieldHeight }}
                >
                  <AppText variant="body" className={selected ? 'font-sans-bold text-[15.5px] text-white' : 'font-sans-bold text-[15.5px] text-text'}>
                    {option.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View className="gap-1.5">
        <AppText variant="label">Marka *</AppText>
        <TextInput allowFontScaling={false} {...chain.field(0)} value={brand} autoCapitalize="words" onChangeText={(text) => {
            setBrand(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Model *</AppText>
        <TextInput allowFontScaling={false} {...chain.field(1)} value={model} autoCapitalize="words" onChangeText={(text) => {
            setModel(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Renk</AppText>
        <TextInput allowFontScaling={false} {...chain.field(2)} value={color} autoCapitalize="words" onChangeText={(text) => {
            setColor(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Birim</AppText>
        <View className="flex-row gap-3">
          {unitOptions.map((option) => {
            const selected = option === unit;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  setUnit(option);
                  setError(null);
                }}
                accessibilityLabel={fabricUnitLabel(option)}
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
        <AppText variant="label">Birim Fiyat (TL)</AppText>
        <TextInput allowFontScaling={false}
          {...chain.field(3)}
          value={priceText}
          onChangeText={setPriceText}
          keyboardType="decimal-pad"
          className={FIELD_CLASS}
          style={{ height: TOUCH.fieldHeight }}
        />
        {moneyTextError(priceText) !== null && (
          <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
            {moneyTextError(priceText)}
          </AppText>
        )}
      </View>

      {error !== null && (
        <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
          {error}
        </AppText>
      )}
    </FormModal>
  );
}
