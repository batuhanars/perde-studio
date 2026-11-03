import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { CatalogPickModal } from '../../components/shared/CatalogPickModal';
import { FormModal } from '../../components/shared/FormModal';
import { useFieldChain } from '../../components/shared/useFieldChain';
import { AppText } from '../../components/ui/AppText';
import { fabricUnitLabel, orderItemDraftFromFabric, priceToText, type Fabric } from '../../domain/catalog';
import type { OrderItem } from '../../domain/order';
import { buildOrderItemInput } from '../../domain/orderSummary';
import type { FabricUnit } from '../../domain/types';
import { useCatalogStore } from '../../store/catalogStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';

const UNITS: readonly FabricUnit[] = ['mt', 'm2', 'adet'];

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

interface AccessoryFormBoxProps {
  visible: boolean;
  orderId: string;
  /** Verilirse düzenleme kipi (alanlar dolu); yoksa yeni kalem. */
  item: OrderItem | null;
  onClose: () => void;
}

/**
 * Aksesuar kalemi ekle/düzenle formu (Ö2, Ö7): en üstte "Katalogdan Seç" (Teslim
 * K5: ad, birim ve birim fiyat katalog kaydından forma KOPYALANIR, miktar elle
 * kalır; kalem sonraki katalog fiyat değişikliğinden etkilenmez), Ad* (serbest
 * metin yolu aynen durur), Birim (mt / m² / adet çipleri), Miktar, Birim Fiyat (TL). Sayı alanları
 * kumaş formundaki fiyat alanının kalıbında: metin, `parseNum` (virgül), boş =
 * `null`. Ad boşken ya da sayı ayrıştırılamıyorsa Kaydet pasif.
 */
export function AccessoryFormBox({ visible, orderId, item, onClose }: AccessoryFormBoxProps) {
  const markFabricUsed = useCatalogStore((state) => state.markFabricUsed);
  const addOrderItem = useMeasurementStore((state) => state.addOrderItem);
  const updateOrderItem = useMeasurementStore((state) => state.updateOrderItem);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FabricUnit>('mt');
  const [quantityText, setQuantityText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [pickOpen, setPickOpen] = useState(false);
  const chain = useFieldChain(3);

  // Kutu her açıldığında alanlar kipe göre doldurulur (açıkken store güncellenirse taslağın üstüne yazılmaz).
  useEffect(() => {
    if (!visible) return;
    setName(item?.name ?? '');
    setUnit(item?.unit ?? 'mt');
    setQuantityText(priceToText(item?.quantity ?? null));
    setPriceText(priceToText(item?.unitPrice ?? null));
  }, [visible, item?.id]);

  const built = buildOrderItemInput({ name, unit, quantityText, priceText });

  function handleSave() {
    if (!built.ok) return;
    if (item !== null) updateOrderItem(orderId, item.id, built.input);
    else addOrderItem(orderId, built.input);
    onClose();
  }

  function handlePick(fabric: Fabric) {
    const draft = orderItemDraftFromFabric(fabric);
    setName(draft.name);
    setUnit(draft.unit);
    setPriceText(draft.priceText);
    markFabricUsed(fabric.id);
    setPickOpen(false);
  }

  return (
    <>
      <FormModal
        visible={visible}
        title={item !== null ? 'Kalemi Düzenle' : 'Yeni Kalem'}
        onClose={onClose}
        onSave={handleSave}
        canSave={built.ok}
      >
        <Pressable
          onPress={() => setPickOpen(true)}
          accessibilityLabel="Katalogdan Seç"
          className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
          style={{ height: TOUCH.fieldHeight }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-primary">
            Katalogdan Seç
          </AppText>
        </Pressable>

        <View className="gap-1.5">
          <AppText variant="label">Ad *</AppText>
          <TextInput allowFontScaling={false}
            {...chain.field(0)}
            value={name}
            onChangeText={setName}
            placeholder="ör. Korniş"
            placeholderTextColor="#8B999B"
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
        </View>

        <View className="gap-1.5">
          <AppText variant="label">Birim</AppText>
          <View className="flex-row gap-3">
            {UNITS.map((option) => {
              const selected = option === unit;
              return (
                <Pressable
                  key={option}
                  onPress={() => setUnit(option)}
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
          <AppText variant="label">{`Miktar (${fabricUnitLabel(unit)})`}</AppText>
          <TextInput allowFontScaling={false}
            {...chain.field(1)}
            value={quantityText}
            onChangeText={setQuantityText}
            keyboardType="decimal-pad"
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
        </View>

        <View className="gap-1.5">
          <AppText variant="label">Birim Fiyat (TL)</AppText>
          <TextInput allowFontScaling={false}
            {...chain.field(2)}
            value={priceText}
            onChangeText={setPriceText}
            keyboardType="decimal-pad"
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
        </View>
      </FormModal>

      <CatalogPickModal
        visible={pickOpen}
        category="accessory"
        title="Aksesuar Kataloğu"
        onPick={handlePick}
        onClose={() => setPickOpen(false)}
      />
    </>
  );
}
