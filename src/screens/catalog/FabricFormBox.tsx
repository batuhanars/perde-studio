import { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import {
  buildFabricInput,
  DUPLICATE_FABRIC_ERROR,
  findDuplicateFabric,
  fabricLabel,
  fabricUnitLabel,
  priceToText,
  type Fabric,
} from '../../domain/catalog';
import type { FabricUnit } from '../../domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { normalizeOptionalText } from '../../lib/text';
import { TOUCH } from '../../theme/layout';

const UNITS: readonly FabricUnit[] = ['mt', 'm2', 'adet'];

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface FabricFormBoxProps {
  visible: boolean;
  /** Verilirse düzenleme kipi (alanlar dolu, altta "Kataloğdan Kaldır"); yoksa yeni kumaş. */
  fabric: Fabric | null;
  onClose: () => void;
  /** Kaydedilince yeni/güncellenen kumaşın id'si (Kumaş ve Fiyat penceresi P3'te seçili getirmek için kullanır). */
  onSaved?: (fabricId: string) => void;
  /**
   * Birim çiplerinin gösterilen alt kümesi (verilmezse üçü). "Kumaş ve Fiyat"
   * penceresinden açılan yeni kumaş yalnız ürünün birimiyle eşleşebilir (F6);
   * başka birim seçilirse kumaş seçilemez ve listede görünmezdi.
   */
  allowedUnits?: readonly FabricUnit[];
}

/**
 * Kumaş ekle/düzenle formu (Fiyat contract §5b): Marka*, Model*, Renk, Birim
 * (üç çip), Birim Fiyat (TL, `parseNum`, boş olabilir). Yıldızlılar boşken (ya
 * da fiyat ayrıştırılamıyorsa) Kaydet pasif. Düzenlemede "Kataloğdan Kaldır"
 * → onay → arşiv (F7, silme değil).
 */
export function FabricFormBox({ visible, fabric, onClose, onSaved, allowedUnits = UNITS }: FabricFormBoxProps) {
  const addFabric = useCatalogStore((state) => state.addFabric);
  const updateFabric = useCatalogStore((state) => state.updateFabric);
  const archiveFabric = useCatalogStore((state) => state.archiveFabric);

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [unit, setUnit] = useState<FabricUnit>('mt');
  const [priceText, setPriceText] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Kutu her açıldığında alanlar kipe göre doldurulur; bağımlılık bilerek
  // `fabric?.id` (açıkken store güncellenirse taslağın üstüne yazılmaz).
  useEffect(() => {
    if (!visible) return;
    setBrand(fabric?.brand ?? '');
    setModel(fabric?.model ?? '');
    setColor(fabric?.color ?? '');
    setUnit(fabric?.unit ?? allowedUnits[0] ?? 'mt');
    setPriceText(priceToText(fabric?.unitPrice ?? null));
    setError(null);
  }, [visible, fabric?.id]);

  const built = buildFabricInput({ brand, model, color, unit, priceText });

  function handleSave() {
    if (!built.ok) return;
    const duplicate = findDuplicateFabric(
      useCatalogStore.getState().fabrics,
      { brand: built.input.brand, model: built.input.model, color: normalizeOptionalText(built.input.color), unit: built.input.unit },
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

  function handleRemove() {
    if (fabric === null) return;
    Alert.alert(
      'Kumaş kataloğdan kaldırılsın mı?',
      `${fabricLabel(fabric)} kataloğdan kalkar. Önceki siparişlerde adı görünmeye devam eder.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kaldır',
          style: 'destructive',
          onPress: () => {
            archiveFabric(fabric.id);
            onClose();
          },
        },
      ]
    );
  }

  return (
    <FormModal
      visible={visible}
      title={fabric !== null ? 'Kumaşı Düzenle' : 'Yeni Kumaş'}
      onClose={onClose}
      onSave={handleSave}
      canSave={built.ok}
      footerExtra={
        fabric !== null ? (
          <Pressable
            onPress={handleRemove}
            accessibilityLabel="Kataloğdan Kaldır"
            className="items-center justify-center rounded-xl border border-danger-border bg-danger-bg"
            style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
          >
            <AppText variant="body" className="font-sans-bold text-[16px] text-danger-fg">
              Kataloğdan Kaldır
            </AppText>
          </Pressable>
        ) : undefined
      }
    >
      <View className="gap-1.5">
        <AppText variant="label">Marka *</AppText>
        <TextInput value={brand} onChangeText={(text) => {
            setBrand(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Model *</AppText>
        <TextInput value={model} onChangeText={(text) => {
            setModel(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Renk</AppText>
        <TextInput value={color} onChangeText={(text) => {
            setColor(text);
            setError(null);
          }} className={FIELD_CLASS} style={{ height: TOUCH.fieldHeight }} />
      </View>

      <View className="gap-1.5">
        <AppText variant="label">Birim</AppText>
        <View className="flex-row gap-3">
          {allowedUnits.map((option) => {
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
        <TextInput
          value={priceText}
          onChangeText={setPriceText}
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
    </FormModal>
  );
}
