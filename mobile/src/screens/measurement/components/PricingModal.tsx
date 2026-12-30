import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { MessageHost } from '../../../components/shared/MessageHost';
import type { Rect } from '../../../components/shared/keypadPosition';
import { NumericKeypad } from '../../../components/shared/NumericKeypad';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import {
  categoryForProduct,
  fabricColumns,
  layerFabricLines,
  sameName,
  fabricUnitLabel,
  recentFabrics,
  recentModelLine,
  searchFabrics,
  variantLabel,
  type Fabric,
} from '@shared/domain/catalog';
import {
  formatMoney,
  formatMoneyAmount,
  formatQuantityNumber,
  layerTotal,
  pricingModalTitle,
  quantityBoxState,
  quantityFormula,
  catalogDrift,
  recentCardPriceLines,
  layerQuantityUnit,
  suggestedQuantity,
  suggestedQuantityMissing,
  variantDiffText,
} from '@shared/domain/pricing';
import { canApplyPricingToPeers, pricingPeers } from '@shared/domain/pricingPeers';
import { activePleatChoices, fabricPriceUnitText, pricingCatalogScope, pricingStepTitles, pricingVariantChips } from '@shared/domain/pricingPanel';
import { productTypeLabel } from '@shared/domain/productTypes';
import { initialOpenStep, pricingStepsOf, stepAfterSelect, type PricingStep } from '@shared/domain/pricingSteps';
import type { ProductLayer, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { useReadOnly } from '../readOnlyContext';
import { LayerCalcCard } from './LayerCalcCard';
import { ToggleSwitch } from './ToggleSwitch';
import {
  clampWidth,
  LAYOUT,
  PRICING_MODAL_HEIGHT_RATIO,
  PRICING_MODAL_MAX_WIDTH_RATIO,
  PRICING_MODAL_STACK_BELOW,
  PRICING_STACKED_COLUMNS_HEIGHT_RATIO,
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
 * "Kumaş ve Fiyat" penceresi (Fiyat contract §5e, Teslim Revize AO2). Sol: seçimler, KATLANAN adımlar (en çok biri açık):
 * 1 · Katalog (arama, son kullanılanlar, marka · model · renk sütunları), 2 · Tür (jaluzi) ya da 2 · Pile (tül, fon, güneşlik).
 * Sağ (her zaman görünür): Miktar ve Fiyat, Hesap kartı (taban + ek kalemler + Toplam, `layerCalcLines`) ve "+ Ek Kalem".
 * Adım mantığı saf (`domain/pricingSteps.ts`). Değişiklikler ANINDA store'a yazılır, "Vazgeç" yok; "Tamam" yalnız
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
      <MessageHost inModal />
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
  const applyPricingToPeers = useMeasurementStore((state) => state.applyPricingToPeers);
  const setLayerPleat = useMeasurementStore((state) => state.setLayerPleat);
  const setLayerQuantity = useMeasurementStore((state) => state.setLayerQuantity);
  const resetLayerQuantity = useMeasurementStore((state) => state.resetLayerQuantity);
  const setLayerUnitPrice = useMeasurementStore((state) => state.setLayerUnitPrice);
  const setLayerIncluded = useMeasurementStore((state) => state.setLayerIncluded);
  const readOnly = useReadOnly();

  // Hepsine Uygula (AV2): eş yoksa, kopyalanacak bir şey yoksa ya da sipariş kilitliyse düğme yok. Basınca düğmenin yerinde
  // "N <Ürün> güncellendi" yazar; kaynakta (kayıt, fiyat, birim, tür, pile) bir şey değişince düğme geri gelir.
  const peerCount = pricingPeers(win, layer.id).length;
  const applyLabel = productTypeLabel(layer.type);
  const showApplyAll = canApplyPricingToPeers(win, layer, readOnly);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  const sourceSignature = [layer.pricing.fabricId, layer.pricing.unitPrice, layer.pricing.unit, layer.pricing.variantId, layer.pricing.pleatTypeId].join('|');
  useEffect(() => setAppliedCount(null), [sourceSignature]);

  const unit = layerQuantityUnit(layer);
  // Katalog listesi ve yeni kayıt formu: rustikte yalnız mt kayıtları (I2; `adet` alanı ve eski kayıtlar durur).
  // Diğer ürünlerde birim süzmesi yok (Revize R2): grubun bütün kayıtları görünür, satırın birimi seçilen kayıttan gelir.
  const { category, fabricUnits, newLabel } = pricingCatalogScope(layer);
  const selectedFabric = fabrics.find((candidate) => candidate.id === layer.pricing.fabricId) ?? null;
  // D-a: en yeni pile ilk seçenek.
  const activePleats = activePleatChoices(pleatTypes);
  // Perde türü (Revize V2): yalnız jaluzide, kumaş kataloğundan önce. Seçili tür arşivli olsa da çip olarak görünür
  // (kaldırmak için); aktif türlerin yanında yeni tür kısa yolu. Bölüm numaraları bir kayar.
  const selectedVariant = variants.find((candidate) => candidate.id === layer.pricing.variantId) ?? null;
  const variantChips = pricingVariantChips(layer, variants);

  const [openStep, setOpenStep] = useState<PricingStep | null>(() => initialOpenStep(layer));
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
    // Kayıt seçilince Katalog katlanır, varsa 2. adım açılır (AO2/11).
    setOpenStep(stepAfterSelect('catalog', layer));
  }

  function openKeypad(field: 'quantity' | 'price') {
    const node = field === 'quantity' ? quantityRef.current : priceRef.current;
    node?.measureInWindow((x, y, width, height) => setKeypad({ field, rect: { x, y, width, height } }));
  }

  const variantBody = (
    <View className="gap-2">
      {variantChips.length > 0 && (
        <View className="flex-row flex-wrap gap-2.5">
          {variantChips.map((variant) => {
            const on = variant.id === layer.pricing.variantId;
            return (
              <Pressable
                key={variant.id}
                onPress={() => {
                  setLayerVariant(win.id, layer.id, on ? null : variant.id);
                  if (!on) setOpenStep(stepAfterSelect('variant', layer));
                }}
                disabled={readOnly}
                accessibilityLabel={variant.name}
                accessibilityState={{ selected: on, disabled: readOnly }}
                className={
                  on
                    ? 'justify-center rounded-xl border-[1.5px] border-primary bg-primary-light px-3'
                    : 'justify-center rounded-xl border border-line-soft bg-white px-3'
                }
                style={{ minHeight: TOUCH.rowMin, minWidth: '30%', flexGrow: 1 }}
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
        </View>
      )}
      <AppText variant="subtitle" className="text-[13px]">
        Tür farkı katalog fiyatına eklenir.
      </AppText>
    </View>
  );

  // Katalog adımı açıkken (AO2 "yer kazanımı"): arama satırının sağında iki ikon düğme, tek satır kayan Son Kullanılanlar çipleri,
  // Marka/Model/Renk sütunları kalan bütün yüksekliği alır.
  const drift = readOnly ? null : catalogDrift(layer, selectedFabric);
  // Fark satırı (Teslim AY1/AY1b): açık katalog adımında en üstte, katlıyken katlı satırın hemen altında.
  const driftRow =
    drift !== null && selectedFabric !== null ? (
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="subtitle" className="min-w-0 flex-1 text-[13px]" numberOfLines={2}>
          {`Katalogda değişti: ${fabricPriceUnitText(selectedFabric)}`}
        </AppText>
        <Pressable
          onPress={() => selectFabric(selectedFabric)}
          accessibilityLabel="Katalog değişikliğini güncelle"
          className="items-center justify-center rounded-xl border-[1.5px] border-primary bg-primary-light px-4"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-bold text-[13.5px] text-primary">
            Güncelle
          </AppText>
        </Pressable>
      </View>
    ) : null;
  const catalogBody = (
    <View className={stacked ? 'gap-2' : 'min-h-0 flex-1 gap-2'}>
      {driftRow}
      <View className="flex-row items-center gap-2">
        <View
          className="min-w-0 flex-1 flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-3.5"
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
        <AddIconButton label={newLabel} onPress={() => setFormOpen(true)} />
        <Pressable
          onPress={() => setCatalogOpen(true)}
          accessibilityLabel="Kataloğu Düzenle"
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
          style={{ width: TOUCH.buttonMin, height: TOUCH.buttonMin }}
        >
          <MaterialIcons name="edit" size={22} className="text-text-secondary" />
        </Pressable>
      </View>

      {recents.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" className="flex-grow-0">
          {recents.map((recent) => {
            const on = recent.id === layer.pricing.fabricId;
            return (
              <Pressable
                key={recent.id}
                onPress={() => selectFabric(recent)}
                accessibilityLabel={`${recent.brand} ${recentModelLine(recent)}`}
                className={
                  on
                    ? 'justify-center rounded-xl border-[1.5px] border-primary bg-primary-light px-3'
                    : 'justify-center rounded-xl border border-line-soft bg-white px-3'
                }
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText variant="body" className="font-sans-semibold text-[13.5px] text-text-secondary" numberOfLines={1}>
                  {`${recent.brand} ${recentModelLine(recent)} · ${recentCardPriceLines(recent).price}`}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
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
    </View>
  );

  const pleatBody = (
    <View className={`${CARD_CLASS} gap-2.5 p-3.5`}>
      {activePleats.length > 0 && (
        <View className="flex-row flex-wrap gap-2">
          {activePleats.map((pleat) => {
            const on = pleat.id === layer.pricing.pleatTypeId;
            return (
              <Pressable
                key={pleat.id}
                onPress={() => {
                  setLayerPleat(win.id, layer.id, on ? null : pleat.id);
                  if (!on) setOpenStep(stepAfterSelect('pleat', layer));
                }}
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
    </View>
  );

  // Katlı adım özetleri (AO2/9): seçim varsa "✓", yoksa boş daire.
  const selectedPleat = pleatTypes.find((candidate) => candidate.id === layer.pricing.pleatTypeId) ?? null;
  const catalogSummary =
    selectedFabric === null ? null : `${layerFabricLines(layer.pricing, fabrics, variants).name ?? ''} · ${fabricPriceUnitText(selectedFabric)}`;
  const variantSummary = selectedVariant === null ? null : `${selectedVariant.name} · ${variantDiffText(selectedVariant)}`;
  const stepTitles = pricingStepTitles(layer);
  const stepSummaries: Record<PricingStep, string | null> = {
    catalog: catalogSummary,
    variant: variantSummary,
    pleat: selectedPleat === null ? null : selectedPleat.name,
  };
  const stepBodies: Record<PricingStep, ReactNode> = { catalog: catalogBody, variant: variantBody, pleat: pleatBody };

  // Tür / Pile adımında "+" başlığın sağında sabit durur (AX); salt okunurda yok. Katalog adımının "+"ı arama satırında.
  const stepActions: Partial<Record<PricingStep, { label: string; onPress: () => void }>> = readOnly
    ? {}
    : {
        variant: { label: 'Yeni Tür', onPress: () => setVariantFormOpen(true) },
        pleat: { label: 'Yeni Pile', onPress: () => setPleatFormOpen(true) },
      };

  const stepList = pricingStepsOf(layer).map((step) => {
    const action = stepActions[step];
    return openStep === step ? (
      <View key={step} className={step === 'catalog' && !stacked ? 'min-h-0 flex-1 gap-2' : 'gap-2'}>
        {action === undefined ? (
          <AppText variant="label" className={SECTION_TITLE_CLASS}>
            {stepTitles[step]}
          </AppText>
        ) : (
          <View className="flex-row items-center justify-between gap-2">
            <AppText variant="label" className={SECTION_TITLE_CLASS}>
              {stepTitles[step]}
            </AppText>
            <AddIconButton label={action.label} onPress={action.onPress} />
          </View>
        )}
        {stepBodies[step]}
      </View>
    ) : step === 'catalog' && driftRow !== null ? (
      <View key={step} className="gap-2">
        <CollapsedStep title={stepTitles[step]} summary={stepSummaries[step]} onPress={() => setOpenStep(step)} />
        {driftRow}
      </View>
    ) : (
      <CollapsedStep key={step} title={stepTitles[step]} summary={stepSummaries[step]} onPress={() => setOpenStep(step)} />
    );
  });
  // Katalog açıkken Marka/Model/Renk sütunları kalan yüksekliği alır (kaydırma sütunların içinde); 2. adım açıkken içerik
  // doğal boyutta, gerekirse kaydırılır.
  const stepsColumn = stacked ? (
    <View className="gap-2">{stepList}</View>
  ) : openStep === 'catalog' ? (
    <View className="min-h-0 flex-1 gap-2">{stepList}</View>
  ) : (
    <ScrollView className="min-h-0 flex-1" showsVerticalScrollIndicator={false} contentContainerClassName="gap-2">
      {stepList}
    </ScrollView>
  );

  const sideSection = (
    <View className="gap-2">
      <AppText variant="label" className={SECTION_TITLE_CLASS}>
        Miktar ve Fiyat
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

      <LayerCalcCard windowId={win.id} layer={layer} cardClassName={CARD_CLASS} titleClassName={SECTION_TITLE_CLASS} />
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
          accessibilityLabel="İşe dahil"
          accessibilityState={{ checked: layer.included, disabled: readOnly }}
          className={readOnly ? 'flex-row items-center justify-between border-b border-line bg-white px-6 opacity-60' : 'flex-row items-center justify-between border-b border-line bg-white px-6'}
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText variant="body" className="font-sans-semibold text-base text-text-secondary">
            İşe dahil
          </AppText>
          <ToggleSwitch on={layer.included} />
        </Pressable>

        {stacked ? (
          <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 py-4">
            {stepsColumn}
            {sideSection}
          </ScrollView>
        ) : (
          <View className="min-h-0 flex-1 flex-row gap-4 px-6 py-4">
            {stepsColumn}
            <ScrollView showsVerticalScrollIndicator={false} style={{ width: sideWidth, flexGrow: 0, flexShrink: 0 }}>
              {sideSection}
            </ScrollView>
          </View>
        )}

        <View className="flex-row items-center justify-between gap-3 border-t border-line bg-white px-6 py-3.5">
          <AppText variant="body" className="flex-1 font-sans-bold text-lg text-text" numberOfLines={2}>
            {`Toplam ${formatMoney(layerTotal(layer))}${layer.included ? '' : ' · işe dahil değil'}`}
          </AppText>
          {showApplyAll && (
            <Pressable
              onPress={() => setAppliedCount(applyPricingToPeers(win.id, layer.id))}
              disabled={appliedCount !== null}
              accessibilityLabel="Hepsine Uygula"
              className="items-center justify-center rounded-xl border border-primary px-5 py-1.5"
              style={{ minHeight: TOUCH.buttonMax }}
            >
              {appliedCount === null ? (
                <>
                  <AppText variant="body" className="font-sans-bold text-base text-primary">
                    Hepsine Uygula
                  </AppText>
                  <AppText variant="body" className="text-sm text-text-secondary">
                    {`Bu penceredeki ${peerCount} ${applyLabel} daha`}
                  </AppText>
                </>
              ) : (
                <AppText variant="body" className="font-sans-bold text-base text-primary">
                  {`${appliedCount} ${applyLabel} güncellendi`}
                </AppText>
              )}
            </Pressable>
          )}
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
        onSaved={(variantId) => {
          setLayerVariant(win.id, layer.id, variantId);
          setOpenStep(stepAfterSelect('variant', layer));
        }}
      />

      <PleatTypeFormBox
        visible={pleatFormOpen}
        pleat={null}
        onClose={() => setPleatFormOpen(false)}
        onSaved={(pleatTypeId) => {
          setLayerPleat(win.id, layer.id, pleatTypeId);
          setOpenStep(stepAfterSelect('pleat', layer));
        }}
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
 * Katlı adım satırı (AO2/9): `✓` (seçim varsa) ya da boş daire, adım adı, seçimin özeti ("Seçilmedi"), sağda "Değiştir".
 * Satırın tamamı dokunma hedefi.
 */
function AddIconButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
      style={{ width: TOUCH.buttonMin, height: TOUCH.buttonMin }}
    >
      <MaterialIcons name="add" size={26} className="text-primary" />
    </Pressable>
  );
}

function CollapsedStep({ title, summary, onPress }: { title: string; summary: string | null; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`${title}, değiştir`}
      className={`${CARD_CLASS} flex-row items-center gap-2.5 px-3.5`}
      style={{ minHeight: TOUCH.rowMin }}
    >
      <MaterialIcons
        name={summary === null ? 'radio-button-unchecked' : 'check-circle'}
        size={20}
        className={summary === null ? 'text-text-label' : 'text-primary'}
      />
      <AppText variant="body" className="font-sans-bold text-[13.5px] text-text-muted">
        {title}
      </AppText>
      <AppText variant="body" className="min-w-0 flex-1 font-sans-medium text-[14px] text-text" numberOfLines={1}>
        {summary ?? 'Seçilmedi'}
      </AppText>
      <AppText variant="body" className="font-sans-bold text-[14px] text-primary">
        Değiştir
      </AppText>
    </Pressable>
  );
}

interface ColumnItem {
  key: string;
  label: string;
  /** Satırın sağında küçük metin (kaydın fiyatı ve birimi, Revize R2). */
  meta?: string;
  on: boolean;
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
