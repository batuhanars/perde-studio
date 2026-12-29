import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { buildLineItemCatalogSave, fabricUnitLabel, moneyTextError, priceToText, type CatalogCategory, type Fabric } from '@shared/domain/catalog';
import type { OrderItem } from '@shared/domain/order';
import { applyCatalogPick, catalogCardPriceText, catalogCardTitle, leaveCatalogSummary, lineItemFormMode } from '@shared/domain/lineItemForm';
import { buildOrderItemInput } from '@shared/domain/orderSummary';
import type { FabricUnit } from '@shared/domain/types';
import { placeholder } from '../../lib/placeholder';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';
import { CatalogPickModal } from './CatalogPickModal';
import { FormModal } from './FormModal';
import { useFieldChain } from './useFieldChain';

const UNITS: readonly FabricUnit[] = ['mt', 'm2', 'adet'];

const FIELD_CLASS = 'rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text';

/** Satır kalemi girdisi (ad, birim, miktar, birim fiyat): sipariş aksesuarı ve katman ek kalemi AYNI şekli kullanır. */
export type LineItemInput = Omit<OrderItem, 'id' | 'supplyStatus' | 'supplyOrderedAt'>;

interface LineItemFormBoxProps {
  visible: boolean;
  /** Kutu başlığı ("Yeni Kalem", "Yeni Ek Kalem" …). */
  title: string;
  /** Düzenleme kipinde başlangıç değerleri; `null` = yeni kalem (alanlar boş). */
  initial: LineItemInput | null;
  /** Düzenlenen kalemin kimliği (kutu her açılışta ve kalem değişince alanları yeniden doldurur); yeni kalemde `null`. */
  initialKey: string | null;
  /** "Katalogdan Seç" hangi katalog grubunu açar (aksesuar: `accessory`, ek kalem: `side_product`). */
  category: CatalogCategory;
  /** Katalog seçici penceresinin başlığı. */
  pickTitle: string;
  onSave: (input: LineItemInput) => void;
  onClose: () => void;
}

/**
 * Kalem ekle/düzenle formu (Sipariş Özeti Ö2, Ö7; Teslim K5; Revize L6): en üstte "Katalogdan Seç" (ad, birim ve
 * birim fiyat katalog kaydından forma KOPYALANIR, miktar elle kalır; kalem sonraki katalog fiyat
 * değişikliğinden etkilenmez), Ad* (serbest metin yolu aynen durur), Birim (mt / m² / adet çipleri), Miktar,
 * Birim Fiyat (TL). Sayı alanları kumaş formundaki fiyat alanının kalıbında: metin, `parseNum` (virgül), boş
 * = `null`. Ad boşken ya da sayı ayrıştırılamıyorsa Kaydet pasif.
 *
 * İki yer kullanır (Rule of Three değil ama iki kopya sapar): Sipariş Özeti'nin aksesuar formu ve kumaş-fiyat
 * penceresindeki ek kalem formu; farkları başlık, katalog grubu ve kaydetme eylemi.
 */
export function LineItemFormBox({ visible, title, initial, initialKey, category, pickTitle, onSave, onClose }: LineItemFormBoxProps) {
  const markFabricUsed = useCatalogStore((state) => state.markFabricUsed);
  const addFabric = useCatalogStore((state) => state.addFabric);
  const fabrics = useCatalogStore((state) => state.fabrics);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<FabricUnit>('mt');
  const [quantityText, setQuantityText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [pickOpen, setPickOpen] = useState(false);
  // "Kataloğa da kaydet" (AN/19): yalnız yeni kalemde ve katalogdan seçilmeden yazılırken görünür, varsayılan kapalı.
  const [fromCatalog, setFromCatalog] = useState(false);
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  // Özet kipinde (Teslim AW1) seçilen kayıt kartta gösterilir; Ad/Birim alanları gizlenir.
  const [picked, setPicked] = useState<Fabric | null>(null);
  const summary = lineItemFormMode(initial, fromCatalog) === 'summary' && picked !== null;
  const chain = useFieldChain(summary ? 2 : initial === null && !fromCatalog && saveToCatalog ? 5 : 3);
  const quantityRef = useRef<TextInput | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    },
    []
  );

  // Kutu her açıldığında alanlar kipe göre doldurulur (açıkken store güncellenirse taslağın üstüne yazılmaz).
  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? '');
    setUnit(initial?.unit ?? 'mt');
    setQuantityText(priceToText(initial?.quantity ?? null));
    setPriceText(priceToText(initial?.unitPrice ?? null));
    setFromCatalog(false);
    setPicked(null);
    setSaveToCatalog(false);
    setBrand('');
    setModel('');
  }, [visible, initialKey]);

  const built = buildOrderItemInput({ name, unit, quantityText, priceText });
  const catalogChoiceVisible = initial === null && !fromCatalog;
  const catalogSave = catalogChoiceVisible && saveToCatalog ? buildLineItemCatalogSave({ category, brand, model, unit, priceText }, fabrics) : null;

  function handleSave() {
    if (!built.ok) return;
    if (catalogSave !== null) {
      if (!catalogSave.ok) return;
      const id = addFabric(catalogSave.input);
      if (id === null) return;
      markFabricUsed(id);
      onSave({ ...built.input, name: catalogSave.label });
      onClose();
      return;
    }
    onSave(built.input);
    onClose();
  }

  function handlePick(fabric: Fabric) {
    // Miktar korunur (Değiştir'de yazılmış miktar kaybolmaz); Ad/Birim/Birim Fiyat kayıttan gelir.
    const next = applyCatalogPick({ name, unit, quantityText, priceText, fromCatalog }, fabric);
    setName(next.name);
    setUnit(next.unit);
    setPriceText(next.priceText);
    setFromCatalog(next.fromCatalog);
    setPicked(fabric);
    setSaveToCatalog(false);
    markFabricUsed(fabric.id);
    setPickOpen(false);
    // Seçim penceresi kapanırken odak verilirse yutulur; kısa gecikmeyle Miktar odak alır (klavye açılır).
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => quantityRef.current?.focus(), 350);
  }

  function handleManualEntry() {
    setFromCatalog(leaveCatalogSummary({ name, unit, quantityText, priceText, fromCatalog }).fromCatalog);
  }

  return (
    <>
      <FormModal visible={visible} title={title} onClose={onClose} onSave={handleSave} canSave={built.ok && (catalogSave === null || catalogSave.ok)}>
        {summary && picked !== null ? (
          <View className="flex-row items-center gap-2.5 rounded-xl border border-line-soft bg-white px-3.5" style={{ minHeight: TOUCH.rowMin }}>
            <MaterialIcons name="check-circle" size={20} className="text-primary" />
            <View className="min-w-0 flex-1 py-2">
              <AppText variant="body" className="font-sans-bold text-[14.5px] text-text" numberOfLines={2}>
                {catalogCardTitle(picked)}
              </AppText>
              <AppText variant="measurement" className="font-num-semibold text-[14px] text-primary" numberOfLines={1}>
                {catalogCardPriceText(picked)}
              </AppText>
            </View>
            <Pressable onPress={() => setPickOpen(true)} accessibilityLabel="Değiştir" hitSlop={8} className="justify-center" style={{ minHeight: TOUCH.rowMin }}>
              <AppText variant="body" className="font-sans-bold text-[14px] text-primary">
                Değiştir
              </AppText>
            </Pressable>
            <Pressable onPress={handleManualEntry} accessibilityLabel="Elle Gir" hitSlop={8} className="justify-center" style={{ minHeight: TOUCH.rowMin }}>
              <AppText variant="body" className="font-sans-bold text-[14px] text-primary">
                Elle Gir
              </AppText>
            </Pressable>
          </View>
        ) : (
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
        )}

        {!summary && (
          <View className="gap-1.5">
            <AppText variant="label">Ad *</AppText>
            <TextInput
              allowFontScaling={false}
              {...chain.field(0)}
              value={name}
              onChangeText={(text) => {
                setName(text);
                // Katalogdan seçilen adı elle değiştirmek kalemi yeniden elle yazılmış sayar.
                setFromCatalog(false);
              }}
              autoCapitalize="words"
              {...placeholder('Örn. Korniş')}
              className={FIELD_CLASS}
              style={{ height: TOUCH.fieldHeight }}
            />
          </View>
        )}

        {!summary && (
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
        )}

        <View className="gap-1.5">
          <AppText variant="label">{`Miktar (${fabricUnitLabel(unit)})`}</AppText>
          <TextInput
            allowFontScaling={false}
            {...chain.field(summary ? 0 : 1)}
            ref={(node) => {
              chain.field(summary ? 0 : 1).ref(node);
              quantityRef.current = node;
            }}
            value={quantityText}
            onChangeText={setQuantityText}
            keyboardType="decimal-pad"
            className={FIELD_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          />
        </View>

        <View className="gap-1.5">
          <AppText variant="label">Birim Fiyat (TL)</AppText>
          <TextInput
            allowFontScaling={false}
            {...chain.field(summary ? 1 : 2)}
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

        {catalogChoiceVisible && (
          <View className="gap-3">
            <Pressable
              onPress={() => {
                const next = !saveToCatalog;
                setSaveToCatalog(next);
                // Marka Ad ile ön dolu gelir; kullanıcı değiştirebilir.
                if (next && brand === '') setBrand(name.trim());
              }}
              accessibilityRole="checkbox"
              accessibilityLabel="Kataloğa da kaydet"
              accessibilityState={{ checked: saveToCatalog }}
              className="flex-row items-center gap-3"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <View
                className={saveToCatalog ? 'items-center justify-center rounded-md bg-primary' : 'items-center justify-center rounded-md border-[1.5px] border-line-strong bg-white'}
                style={{ width: TOUCH.rowMin - 12, height: TOUCH.rowMin - 12 }}
              >
                {saveToCatalog && (
                  <AppText variant="body" className="font-sans-bold text-base text-white">
                    ✓
                  </AppText>
                )}
              </View>
              <AppText variant="body" className="font-sans-semibold text-base text-text">
                Kataloğa da kaydet
              </AppText>
            </Pressable>

            {saveToCatalog && (
              <>
                <View className="gap-1.5">
                  <AppText variant="label">Marka *</AppText>
                  <TextInput
                    allowFontScaling={false}
                    {...chain.field(3)}
                    value={brand}
                    onChangeText={setBrand}
                    {...placeholder('Marka adı')}
                    autoCapitalize="words"
                    className={FIELD_CLASS}
                    style={{ height: TOUCH.fieldHeight }}
                  />
                </View>
                <View className="gap-1.5">
                  <AppText variant="label">Model *</AppText>
                  <TextInput
                    allowFontScaling={false}
                    {...chain.field(4)}
                    value={model}
                    onChangeText={setModel}
                    {...placeholder('Model adı')}
                    autoCapitalize="words"
                    className={FIELD_CLASS}
                    style={{ height: TOUCH.fieldHeight }}
                  />
                </View>
                {catalogSave !== null && !catalogSave.ok && catalogSave.error !== null && (
                  <AppText variant="body" className="font-sans-semibold text-[14.5px] text-danger-fg">
                    {catalogSave.error}
                  </AppText>
                )}
              </>
            )}
          </View>
        )}
      </FormModal>

      <CatalogPickModal visible={pickOpen} category={category} title={pickTitle} onPick={handlePick} onClose={() => setPickOpen(false)} />
    </>
  );
}
