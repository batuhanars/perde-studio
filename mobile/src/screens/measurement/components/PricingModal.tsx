import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import {
  activeVariantsOf,
  catalogCategoryInfo,
  categoryForProduct,
  fabricColumns,
  hasVariantPicker,
  sameName,
  fabricUnitLabel,
  pleatTypesNewestFirst,
  recentFabrics,
  recentModelLine,
  searchFabrics,
  variantLabel,
  type CatalogCategory,
  type Fabric,
} from '../../../domain/catalog';
import {
  formatMoney,
  formatMoneyAmount,
  formatQuantityNumber,
  pricingModalTitle,
  pricingSummaryLine,
  quantityBoxState,
  quantityFormula,
  recentCardPriceLines,
  layerQuantityUnit,
  suggestedQuantity,
  suggestedQuantityMissing,
  usesDefaultUnit,
  variantDiffText,
  withAddonsTotalText,
} from '../../../domain/pricing';
import type { FabricUnit, ProductLayer, ProductType, Window } from '../../../domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useReadOnly } from '../readOnlyContext';
import { LayerAddonsSection } from './LayerAddonsSection';
import { ToggleSwitch } from './ToggleSwitch';
import {
  clampWidth,
  LAYOUT,
  PRICING_MODAL_HEIGHT_RATIO,
  PRICING_MODAL_MAX_WIDTH_RATIO,
  PRICING_MODAL_STACK_BELOW,
  PRICING_RECENT_CARD_HEIGHT_RATIO,
  PRICING_STACKED_COLUMNS_HEIGHT_RATIO,
  PRICING_RECENT_CARD_WIDTH_RATIO,
  TOUCH,
} from '../../../theme/layout';
import { CatalogModal } from '../../catalog/CatalogModal';
import { FabricFormBox } from '../../catalog/FabricFormBox';
import { ProductVariantFormBox } from '../../catalog/ProductVariantFormBox';
import { PleatTypeFormBox } from '../../settings/PleatTypeFormBox';

interface PricingModalProps {
  /** `null` iken kapalı. Katman her render'da `win`den okunur: değişiklikler anında görünür. */
  win: Window;
  layerId: string | null;
  /** Panel etiketi ("Tül", "Güneşlik 2" …). */
  layerLabel: string;
  roomName: string;
  onClose: () => void;
  /**
   * Verilirse (perde hızlı menüsünden açılış, Teslim J7) başlığın sağında geri oku görünür ve
   * "Tamam" bunu çağırır (menüye döner); verilmezse bugünkü gibi "Tamam" kapatır.
   */
  onBack?: () => void;
}

type KeypadField = { field: 'quantity' | 'price'; rect: Rect };

/** Kart zemini ve kenarı (tasarım: `#fff`, `1px #DFE5E6`, köşe 12) — `line-soft` token'ı. */
const CARD_CLASS = 'rounded-xl border border-line-soft bg-white';
const SECTION_TITLE_CLASS = 'font-sans-bold text-[12px] tracking-[0.1em] text-text-label';

/** Tasarımın 56 yüksek, 30 punto değer kutuları (`TOUCH.fieldHeight` = 56). */
const VALUE_BOX_CLASS = 'flex-row items-center justify-between rounded-[10px] border-[1.5px] border-line-strong bg-surface px-3.5';

/**
 * "Kumaş ve Fiyat" penceresi (Fiyat contract §5e). Tasarımın "Perde Ekle"
 * modalından: bölüm 1 Ürün Tipi ve bölüm 3 Konum YOK (Ölçü Modeli v2 kaldırdı).
 * Sol: kumaş kataloğu (arama, son kullanılanlar, marka · model · renk
 * sütunları, "+ Yeni Kumaş"). Sağ: pile (yalnız tül ve fon), miktar ve birim
 * fiyat; altında "Ek Kalemler" (Teslim Revize L6: motor, ek parça). Değişiklikler ANINDA store'a yazılır, "Vazgeç" yok; "Tamam" yalnız
 * kapatır (geri al zaten var).
 *
 * Boyut oranla: ekranın en çok %85 genişliği, yüksekliği tasarım oranı
 * (`PRICING_MODAL_HEIGHT_RATIO`, tavan %90). Genişlik `PRICING_MODAL_STACK_BELOW`
 * altına düşerse sağ sütun katalogun altına iner ve gövde kaydırılır.
 */
export function PricingModal({ win, layerId, layerLabel, roomName, onClose, onBack }: PricingModalProps) {
  const layer = layerId === null ? null : (win.productLayers.find((candidate) => candidate.id === layerId) ?? null);
  return (
    <Modal visible={layer !== null} transparent animationType="fade" onRequestClose={onClose}>
      {layer !== null && <PricingModalBody win={win} layer={layer} layerLabel={layerLabel} roomName={roomName} onClose={onClose} onBack={onBack} />}
    </Modal>
  );
}

function PricingModalBody({
  win,
  layer,
  layerLabel,
  roomName,
  onClose,
  onBack,
}: {
  win: Window;
  layer: ProductLayer;
  layerLabel: string;
  roomName: string;
  onClose: () => void;
  onBack?: () => void;
}) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const boxWidth = Math.min(clampWidth(screenWidth, LAYOUT.pricingModal), screenWidth * PRICING_MODAL_MAX_WIDTH_RATIO);
  const boxHeight = screenHeight * PRICING_MODAL_HEIGHT_RATIO;
  const stacked = boxWidth < PRICING_MODAL_STACK_BELOW;
  const sideWidth = clampWidth(boxWidth, LAYOUT.pricingModalSide);

  const fabrics = useCatalogStore((state) => state.fabrics);
  const pleatTypes = useCatalogStore((state) => state.pleatTypes);
  const settings = useCatalogStore((state) => state.settings);
  const variants = useCatalogStore((state) => state.productVariants);
  const setLayerFabric = useMeasurementStore((state) => state.setLayerFabric);
  const setLayerVariant = useMeasurementStore((state) => state.setLayerVariant);
  const setLayerPleat = useMeasurementStore((state) => state.setLayerPleat);
  const setLayerQuantity = useMeasurementStore((state) => state.setLayerQuantity);
  const resetLayerQuantity = useMeasurementStore((state) => state.resetLayerQuantity);
  const setLayerUnitPrice = useMeasurementStore((state) => state.setLayerUnitPrice);
  const setLayerIncluded = useMeasurementStore((state) => state.setLayerIncluded);
  const readOnly = useReadOnly();

  const unit = layerQuantityUnit(layer);
  // Katalog listesi ve yeni kayıt formu: rustikte yalnız mt kayıtları (I2; `adet` alanı ve eski kayıtlar durur).
  // Diğer ürünlerde birim süzmesi yok (Revize R2): grubun bütün kayıtları görünür, satırın birimi seçilen kayıttan gelir.
  const fabricUnits: readonly FabricUnit[] | undefined = layer.type === 'rustik' ? ['mt'] : undefined;
  const selectedFabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId) ?? null;
  // Pile: tül, fon ve güneşlikte (A-h); güneşlikte isteğe bağlı.
  // Varsayılan dışı birimde (kayıt adet ya da m²) pile gizlenir, saklı `pleatTypeId` silinmez (Revize R3).
  const hasPleat = (layer.type === 'tul' || layer.type === 'fon' || layer.type === 'guneslik') && usesDefaultUnit(layer);
  // D-a: en yeni pile ilk seçenek.
  const activePleats = pleatTypesNewestFirst(pleatTypes.filter((pleat) => pleat.archivedAt === null));
  // Perde türü (Revize V2): yalnız jaluzide, kumaş kataloğundan önce. Seçili tür arşivli olsa da çip olarak görünür
  // (kaldırmak için); aktif türlerin yanında yeni tür kısa yolu. Bölüm numaraları bir kayar.
  const hasVariants = hasVariantPicker(layer.type);
  const activeVariants = hasVariants ? activeVariantsOf(variants, layer.type) : [];
  const selectedVariant = variants.find((candidate) => candidate.id === layer.pricing.variantId) ?? null;
  const variantChips = selectedVariant !== null && !activeVariants.some((variant) => variant.id === selectedVariant.id) ? [selectedVariant, ...activeVariants] : activeVariants;
  const sectionBase = hasVariants ? 1 : 0;

  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<string | null>(selectedFabric?.brand ?? null);
  const [model, setModel] = useState<string | null>(selectedFabric?.model ?? null);
  const [formOpen, setFormOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [pleatFormOpen, setPleatFormOpen] = useState(false);
  const [variantFormOpen, setVariantFormOpen] = useState(false);
  const [keypad, setKeypad] = useState<KeypadField | null>(null);
  const quantityRef = useRef<View>(null);
  const priceRef = useRef<View>(null);

  // Seçici ürünün katalog grubuna VE birim kuralına göre süzülür (K3); önceden seçilmiş başka gruptaki kayıt `id` ile okunmaya devam eder.
  const category = categoryForProduct(layer.type);
  const newLabel = layer.type === 'rustik' ? 'Yeni Rustik' : catalogCategoryInfo(category).newLabel;
  const unitFabrics = searchFabrics(fabrics, '', fabricUnits, category);
  const matching = searchFabrics(fabrics, query, fabricUnits, category);
  const columns = fabricColumns(matching, brand, model);
  const recents = recentFabrics(fabrics, fabricUnits, undefined, category);

  const missing = suggestedQuantityMissing(layer, win, pleatTypes, settings);
  const suggested = suggestedQuantity(layer, win, pleatTypes, settings);
  const formula = quantityFormula(layer, win, pleatTypes, settings);
  const boxState = quantityBoxState(layer.pricing, missing, suggested, formula);
  const unitText = fabricUnitLabel(unit);

  function selectFabric(fabric: Fabric) {
    setBrand(fabric.brand);
    setModel(fabric.model);
    setLayerFabric(win.id, layer.id, fabric.id);
  }

  function openKeypad(field: 'quantity' | 'price') {
    const node = field === 'quantity' ? quantityRef.current : priceRef.current;
    node?.measureInWindow((x, y, width, height) => setKeypad({ field, rect: { x, y, width, height } }));
  }

  const variantSection = hasVariants ? (
    <View className="gap-2">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        1 · Tür
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5">
        {variantChips.map((variant) => {
          const on = variant.id === layer.pricing.variantId;
          return (
            <Pressable
              key={variant.id}
              onPress={() => setLayerVariant(win.id, layer.id, on ? null : variant.id)}
              disabled={readOnly}
              accessibilityLabel={variant.name}
              accessibilityState={{ selected: on, disabled: readOnly }}
              className={
                on
                  ? 'justify-center rounded-xl border-[1.5px] border-primary bg-primary-light px-3'
                  : 'justify-center rounded-xl border border-line-soft bg-white px-3'
              }
              style={{ minHeight: TOUCH.rowMin, minWidth: boxWidth * PRICING_RECENT_CARD_WIDTH_RATIO }}
            >
              <AppText variant="body" className="font-sans-bold text-[14.5px] text-text" numberOfLines={1}>
                {variant.name}
              </AppText>
              <AppText variant="measurement" className="font-num-semibold text-[14px] text-primary" numberOfLines={1}>
                {variantDiffText(variant)}
              </AppText>
            </Pressable>
          );
        })}
        {!readOnly && (
          <Pressable
            onPress={() => setVariantFormOpen(true)}
            accessibilityLabel="Yeni Tür"
            className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg px-4"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className="font-sans-bold text-base text-primary" numberOfLines={1}>
              + Yeni Tür
            </AppText>
          </Pressable>
        )}
      </ScrollView>
      <AppText variant="subtitle" className="text-[13px]">
        Tür farkı katalog fiyatına eklenir.
      </AppText>
    </View>
  ) : null;

  const catalogSection = (
    <View className={stacked ? 'gap-2' : 'min-h-0 flex-1 gap-2'}>
      {variantSection}
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {catalogSectionTitle(layer.type, category, sectionBase)}
      </AppText>

      <View
        className="flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-3.5"
        style={{ height: TOUCH.buttonMin }}
      >
        <MaterialIcons name="search" size={20} className="text-text-label" />
        <TextInput allowFontScaling={false}
          value={query}
          onChangeText={setQuery}
          placeholder="Marka, model veya renk ara"
          placeholderTextColor="#8B999B"
          className="flex-1 font-sans text-base text-text"
        />
      </View>

      {recents.length > 0 && (
        <View className="gap-1.5">
          <AppText variant="body" className="font-sans-bold text-[13px] text-text-muted">
            Son Kullanılanlar
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2.5">
            {recents.map((recent) => {
              const on = recent.id === layer.pricing.fabricId;
              return (
                <Pressable
                  key={recent.id}
                  onPress={() => selectFabric(recent)}
                  accessibilityLabel={`${recent.brand} ${recentModelLine(recent)}`}
                  className={
                    on
                      ? 'justify-center rounded-xl border-[1.5px] border-primary bg-primary-light px-2.5'
                      : 'justify-center rounded-xl border border-line-soft bg-white px-2.5'
                  }
                  style={{ width: boxWidth * PRICING_RECENT_CARD_WIDTH_RATIO, minHeight: boxHeight * PRICING_RECENT_CARD_HEIGHT_RATIO }}
                >
                  <AppText variant="body" className="font-sans-bold text-[13px] text-text-secondary" numberOfLines={1}>
                    {recent.brand}
                  </AppText>
                  <AppText variant="body" className="font-sans-medium text-[13px] text-text-muted" numberOfLines={1}>
                    {recentModelLine(recent)}
                  </AppText>
                  {/* Fiyat ve birim iki satırda (Revize V4): "500 TL" / "/ adet" kesilmez; fiyat sığmazsa alt satıra sarar, kart uzar. */}
                  <AppText variant="measurement" className="font-num-semibold text-[18px] text-primary">
                    {recentCardPriceLines(recent).price}
                  </AppText>
                  {recentCardPriceLines(recent).unit !== null && (
                    <AppText variant="body" className="font-sans-medium text-[12.5px] text-text-label" numberOfLines={1}>
                      {recentCardPriceLines(recent).unit}
                    </AppText>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {unitFabrics.length === 0 ? (
        <View className={`${CARD_CLASS} items-center justify-center p-5`} style={stacked ? undefined : { flex: 1 }}>
          <AppText variant="subtitle" className="text-center text-[15px]">
            Bu katalogda uygun kayıt yok.
          </AppText>
        </View>
      ) : matching.length === 0 ? (
        <View className={`${CARD_CLASS} items-center justify-center p-5`} style={stacked ? undefined : { flex: 1 }}>
          <AppText variant="subtitle" className="text-center text-[15px]">
            Eşleşen kayıt bulunamadı.
          </AppText>
        </View>
      ) : (
        <View className="flex-row gap-3" style={stacked ? { height: screenHeight * PRICING_STACKED_COLUMNS_HEIGHT_RATIO } : { flex: 1, minHeight: 0 }}>
          <FabricColumn
            title="Marka"
            items={columns.brands.map((name) => ({ key: name, label: name, on: brand !== null && sameName(name, brand) }))}
            onPress={(name) => {
              setBrand(name);
              setModel(null);
            }}
          />
          <FabricColumn
            title="Model"
            items={columns.models.map((name) => ({ key: name, label: name, on: model !== null && sameName(name, model) }))}
            onPress={(name) => setModel(name)}
          />
          <FabricColumn
            title="Renk / Varyant"
            items={columns.variants.map((fabric) => ({
              key: fabric.id,
              label: variantLabel(fabric),
              meta: fabricPriceUnitText(fabric),
              on: fabric.id === layer.pricing.fabricId,
            }))}
            onPress={(id) => {
              const fabric = columns.variants.find((candidate) => candidate.id === id);
              if (fabric !== undefined) selectFabric(fabric);
            }}
          />
        </View>
      )}

      <View className="flex-row gap-2">
        <Pressable
          onPress={() => setFormOpen(true)}
          accessibilityLabel={newLabel}
          className="flex-1 items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg px-2"
          style={{ height: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-primary" numberOfLines={1}>
            + {newLabel}
          </AppText>
        </Pressable>
        <Pressable
          onPress={() => setCatalogOpen(true)}
          accessibilityLabel="Kataloğu Düzenle"
          className="flex-1 items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-2"
          style={{ height: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-text-secondary" numberOfLines={1}>
            Kataloğu Düzenle
          </AppText>
        </Pressable>
      </View>
    </View>
  );

  const sideSection = (
    <View className="gap-2">
      {hasPleat && (
        <>
          <AppText variant="label" className={SECTION_TITLE_CLASS}>
            {layer.type === 'guneslik' ? '2 · Pile (isteğe bağlı)' : '2 · Pile'}
          </AppText>
          <View className={`${CARD_CLASS} gap-2.5 p-3.5`}>
            {activePleats.length > 0 && (
              <View className="flex-row flex-wrap gap-2">
                {activePleats.map((pleat) => {
                  const on = pleat.id === layer.pricing.pleatTypeId;
                  return (
                    <Pressable
                      key={pleat.id}
                      onPress={() => setLayerPleat(win.id, layer.id, on ? null : pleat.id)}
                      accessibilityLabel={pleat.name}
                      accessibilityState={{ selected: on }}
                      className={
                        on
                          ? 'items-center justify-center rounded-[10px] bg-primary px-3'
                          : 'items-center justify-center rounded-[10px] border border-line-soft bg-surface-alt px-3'
                      }
                      style={{ minWidth: '30%', flexGrow: 1, height: TOUCH.buttonMin }}
                    >
                      <AppText
                        variant="body"
                        className={on ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text-secondary'}
                        numberOfLines={1}
                      >
                        {pleat.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Pressable
              onPress={() => setPleatFormOpen(true)}
              accessibilityLabel="Yeni Pile"
              className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
              style={{ height: TOUCH.buttonMin }}
            >
              <AppText variant="body" className="font-sans-bold text-base text-primary">
                + Yeni Pile
              </AppText>
            </Pressable>
          </View>
        </>
      )}

      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        {(hasPleat ? 3 : 2) + sectionBase} · Miktar ve Fiyat
      </AppText>
      <View className={`${CARD_CLASS} gap-3 p-3.5`}>
        <View className="gap-1.5">
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-muted">
            Miktar
          </AppText>
          <Pressable
            ref={quantityRef}
            onPress={() => openKeypad('quantity')}
            accessibilityLabel="Miktar"
            className={VALUE_BOX_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          >
            <View className="shrink flex-row items-baseline gap-1.5">
              <AppText variant="measurement" className="font-num-semibold text-[30px]">
                {formatQuantityNumber(layer.pricing.quantity, unit)}
              </AppText>
              <AppText variant="body" className="font-sans-semibold text-[15px] text-text-label">
                {unitText}
              </AppText>
            </View>
            {boxState.showSuggestedTag && (
              <AppText
                variant="label"
                className="overflow-hidden rounded-md bg-line-faint px-2 py-1 font-sans-bold text-[12px] tracking-[0.05em] text-text-label"
              >
                önerilen
              </AppText>
            )}
          </Pressable>
          {boxState.hint !== null && (
            <AppText variant="subtitle" className="text-[12.5px] leading-[1.3] text-text-label" numberOfLines={2}>
              {boxState.hint}
            </AppText>
          )}
          {boxState.showReset && (
            <Pressable
              onPress={() => resetLayerQuantity(win.id, layer.id)}
              accessibilityLabel="Önerilene dön"
              hitSlop={8}
              className="justify-center self-start"
              style={{ minHeight: TOUCH.rowMin }}
            >
              <AppText variant="body" className="font-sans-bold text-[14.5px] text-primary">
                Önerilene dön
              </AppText>
            </Pressable>
          )}
        </View>

        <View className="gap-1.5">
          <AppText variant="body" className="font-sans-semibold text-[14px] text-text-muted">
            Birim Fiyat
          </AppText>
          <Pressable
            ref={priceRef}
            onPress={() => openKeypad('price')}
            accessibilityLabel="Birim fiyat"
            className={VALUE_BOX_CLASS}
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="measurement" className="font-num-semibold text-[30px]">
              {layer.pricing.unitPrice === null ? '—' : formatMoneyAmount(layer.pricing.unitPrice)}
            </AppText>
            <AppText variant="body" className="font-sans-semibold text-[15px] text-text-label">
              TL
            </AppText>
          </Pressable>
        </View>
      </View>

      <LayerAddonsSection
        windowId={win.id}
        layer={layer}
        title={`${(hasPleat ? 4 : 3) + sectionBase} · Ek Kalemler`}
        cardClassName={CARD_CLASS}
        titleClassName={SECTION_TITLE_CLASS}
      />
    </View>
  );

  return (
    <View className="flex-1 items-center justify-center bg-black/40">
      <View className="overflow-hidden rounded-[18px] bg-surface-raised" style={{ width: boxWidth, height: boxHeight }}>
        <View className="flex-row items-center justify-between gap-3 border-b border-line bg-white px-5 py-3.5">
          <AppText variant="title" className="flex-1 font-sans-bold text-[22px]" numberOfLines={1}>
            {pricingModalTitle(layerLabel, roomName, win.sortIndex + 1)}
          </AppText>
          {onBack !== undefined && (
            <Pressable
              onPress={onBack}
              accessibilityLabel="Geri"
              className="items-center justify-center rounded-xl border border-line"
              style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
            >
              <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
            </Pressable>
          )}
          <Pressable
            onPress={onClose}
            accessibilityLabel="Kapat"
            className="items-center justify-center rounded-xl border border-line"
            style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
          >
            <MaterialIcons name="close" size={22} className="text-text-secondary" />
          </Pressable>
        </View>

        {/* Siparişe dahil (B-g): kapalı ürünün fiyatı görünür ama toplama girmez. Kilitliyken görünür, değişmez. */}
        <Pressable
          onPress={() => setLayerIncluded(win.id, layer.id, !layer.included)}
          disabled={readOnly}
          accessibilityRole="switch"
          accessibilityLabel="Siparişe dahil"
          accessibilityState={{ checked: layer.included, disabled: readOnly }}
          className={readOnly ? 'flex-row items-center justify-between border-b border-line bg-white px-6 opacity-60' : 'flex-row items-center justify-between border-b border-line bg-white px-6'}
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-semibold text-base text-text-secondary">
            Siparişe dahil
          </AppText>
          <ToggleSwitch on={layer.included} />
        </Pressable>

        {stacked ? (
          <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 py-4">
            {catalogSection}
            {sideSection}
          </ScrollView>
        ) : (
          <View className="min-h-0 flex-1 flex-row gap-4 px-6 py-4">
            {catalogSection}
            <ScrollView showsVerticalScrollIndicator={false} style={{ width: sideWidth, flexGrow: 0, flexShrink: 0 }}>
              {sideSection}
            </ScrollView>
          </View>
        )}

        <View className="flex-row items-center justify-between gap-3 border-t border-line bg-white px-6 py-3.5">
          <AppText variant="body" className="flex-1 font-sans-semibold text-base text-text-muted" numberOfLines={2}>
            {withAddonsTotalText(pricingSummaryLine(layer.pricing, unit), layer)}
          </AppText>
          <Pressable
            onPress={onBack ?? onClose}
            accessibilityLabel="Tamam"
            className="items-center justify-center rounded-xl bg-primary px-8"
            style={{ height: TOUCH.buttonMax }}
          >
            <AppText variant="body" className="font-sans-bold text-lg text-white">
              Tamam
            </AppText>
          </Pressable>
        </View>
      </View>

      <FabricFormBox
        visible={formOpen}
        fabric={null}
        lockedCategory={categoryForProduct(layer.type)}
        lockedUnit={layer.type === 'rustik' ? 'mt' : undefined}
        newLabelOverride={newLabel}
        onClose={() => setFormOpen(false)}
        onSaved={(fabricId) => {
          const created = useCatalogStore.getState().fabrics.find((candidate) => candidate.id === fabricId);
          if (created !== undefined) selectFabric(created);
        }}
      />

      <CatalogModal visible={catalogOpen} initialCategory={category} onClose={() => setCatalogOpen(false)} />

      <ProductVariantFormBox
        visible={variantFormOpen}
        productType={layer.type}
        variant={null}
        onClose={() => setVariantFormOpen(false)}
        onSaved={(variantId) => setLayerVariant(win.id, layer.id, variantId)}
      />

      <PleatTypeFormBox
        visible={pleatFormOpen}
        pleat={null}
        onClose={() => setPleatFormOpen(false)}
        onSaved={(pleatTypeId) => setLayerPleat(win.id, layer.id, pleatTypeId)}
      />

      {keypad !== null && (
        <NumericKeypad
          key={keypad.field}
          fieldLabel={keypad.field === 'quantity' ? `Miktar (${unitText})` : 'Birim Fiyat (TL)'}
          currentValue={keypad.field === 'quantity' ? layer.pricing.quantity : layer.pricing.unitPrice}
          fieldRect={keypad.rect}
          unitSuffix={keypad.field === 'quantity' ? unitText : 'TL'}
          onSubmit={(value) =>
            keypad.field === 'quantity'
              ? setLayerQuantity(win.id, layer.id, value)
              : setLayerUnitPrice(win.id, layer.id, value)
          }
          onClose={() => setKeypad(null)}
        />
      )}
    </View>
  );
}

/**
 * Katalog bölümü başlığı: tül/fon/güneşlik "Kumaş Kataloğu", mekanik "Mekanik Kataloğu", rustik "Rustik" (K3).
 * `offset` önce gelen bölüm sayısı (jaluzide "Tür" bölümü, Revize V2): numara bir kayar.
 */
function catalogSectionTitle(type: ProductType, category: CatalogCategory, offset: number): string {
  const number = 1 + offset;
  if (type === 'rustik') return `${number} · Rustik`;
  return category === 'mechanical' ? `${number} · Mekanik Kataloğu` : `${number} · Kumaş Kataloğu`;
}

interface ColumnItem {
  key: string;
  label: string;
  /** Satırın sağında küçük metin (kaydın fiyatı ve birimi, Revize R2). */
  meta?: string;
  on: boolean;
}

/** Kaydın fiyatı birimiyle: "670 TL / mt"; fiyat girilmemişse yalnız birim ("mt", "m²", "adet"). */
function fabricPriceUnitText(fabric: Pick<Fabric, 'unit' | 'unitPrice'>): string {
  const unitText = fabricUnitLabel(fabric.unit);
  return fabric.unitPrice === null ? unitText : `${formatMoney(fabric.unitPrice)} / ${unitText}`;
}

/** Marka / Model / Renk sütunu (tasarım: beyaz kart, 13/700 başlık, 48 yüksek satırlar). */
function FabricColumn({ title, items, onPress }: { title: string; items: ColumnItem[]; onPress: (key: string) => void }) {
  return (
    <View className={`${CARD_CLASS} min-h-0 flex-1 overflow-hidden`}>
      <AppText variant="body" className="border-b border-line-faint px-3 py-2 font-sans-bold text-[13px] text-text-muted" numberOfLines={1}>
        {title}
      </AppText>
      <ScrollView nestedScrollEnabled>
        {items.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => onPress(item.key)}
            accessibilityState={{ selected: item.on }}
            className={
              item.on
                ? 'justify-center border-b border-surface-alt bg-primary-light px-3'
                : 'justify-center border-b border-surface-alt px-3'
            }
            style={{ minHeight: TOUCH.rowMax - 4 }}
          >
            <AppText
              variant="body"
              className={item.on ? 'font-sans-bold text-base text-text' : 'font-sans-medium text-base text-text'}
              numberOfLines={1}
            >
              {item.label}
            </AppText>
            {item.meta !== undefined && (
              <AppText variant="body" className="font-sans-medium text-[12.5px] text-text-label" numberOfLines={1}>
                {item.meta}
              </AppText>
            )}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
