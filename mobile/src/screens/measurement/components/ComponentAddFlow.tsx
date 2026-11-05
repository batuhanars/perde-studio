import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CatalogPickModal } from '../../../components/shared/CatalogPickModal';
import { ColorPickerModal } from '../../../components/shared/ColorPickerModal';
import { fabricLabel, type Fabric } from '../../../domain/catalog';
import {
  componentDetailKind,
  componentTargets,
  componentUsesCatalog,
  type ComponentDetail,
  type ComponentDetailKind,
  type ComponentPick,
  type LayerComponent,
} from '../../../domain/layerComponents';
import { optionsLabel, productLayerLabels } from '../../../domain/product';
import { OPTION_LABELS, type TulGather } from '../../../domain/productOptions';
import type { CurtainSide, ProductLayer } from '../../../domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { ChoiceButton } from './ChoiceButton';

export type ComponentFlowStep = 'layer' | 'detail' | 'catalog';

/** Adım başlığı: pencere başlığı "Toplama · Perde" gibi yazılır. */
export const COMPONENT_STEP_TITLES: Record<ComponentFlowStep, string> = {
  layer: 'Perde',
  detail: 'Detay',
  catalog: 'Katalog',
};

interface ComponentAddFlowProps {
  layers: readonly ProductLayer[];
  component: LayerComponent;
  /** Pencere başlığı için geçerli adım. */
  onStepChange: (step: ComponentFlowStep) => void;
  /** Son adım: `ProductPicker` bileşeni ekler ve pencereyi kapatır. */
  onConfirm: (layerId: string, detail: ComponentDetail, pick: ComponentPick | null) => void;
}

const GATHER_SIDES: readonly TulGather[] = ['left', 'right', 'both'];
const SIDES: readonly CurtainSide[] = ['left', 'right'];

/** Adımsız geçilen ilk adım: tek hedef varsa perde sorulmaz; detay yoksa doğrudan katalog. */
function firstStep(targets: readonly ProductLayer[], kind: ComponentDetailKind | null, component: LayerComponent): ComponentFlowStep {
  if (targets.length > 1) return 'layer';
  return nextAfterLayer(kind, component);
}

function nextAfterLayer(kind: ComponentDetailKind | null, component: LayerComponent): ComponentFlowStep {
  if (kind !== null && kind !== 'none') return 'detail';
  return componentUsesCatalog(component) ? 'catalog' : 'detail';
}

/**
 * Ürün Ekle > Bileşen akışı (Teslim Revize AH): Perde -> Detay -> Katalog. Tek hedef varsa perde adımı, detayı
 * olmayan bileşende detay adımı atlanır. Kapat her adımda hiçbir şey yazmaz (yazma yalnız son adımda, `onConfirm`);
 * `ProductPicker` her açılışta akışı yeniden kurar. Fiyat üretilmez: katalog seçimi birim ve birim fiyatı kopyalar.
 */
export function ComponentAddFlow({ layers, component, onStepChange, onConfirm }: ComponentAddFlowProps) {
  const markFabricUsed = useCatalogStore((state) => state.markFabricUsed);
  const targets = useMemo(() => componentTargets(layers, component), [layers, component]);
  const names = useMemo(() => {
    const labels = productLayerLabels(layers);
    return new Map(layers.map((layer, index) => [layer.id, optionsLabel(layer, labels[index])]));
  }, [layers]);

  const [layerId, setLayerId] = useState<string | null>(targets.length === 1 ? targets[0].id : null);
  const target = targets.find((layer) => layer.id === layerId) ?? null;
  const kind = target === null ? null : componentDetailKind(component, target);
  const [step, setStep] = useState<ComponentFlowStep>(() => firstStep(targets, kind, component));
  const [detail, setDetail] = useState<ComponentDetail>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);

  useEffect(() => onStepChange(step), [step, onStepChange]);

  function confirm(nextDetail: ComponentDetail, pick: ComponentPick | null) {
    if (layerId === null) return;
    onConfirm(layerId, nextDetail, pick);
  }

  function chooseLayer(id: string) {
    setLayerId(id);
    const chosen = targets.find((layer) => layer.id === id);
    if (chosen === undefined) return;
    setStep(nextAfterLayer(componentDetailKind(component, chosen), component));
  }

  /** Detay seçildi: katalog adımı varsa ona geçilir, yoksa (kurdele) doğrudan eklenir. */
  function chooseDetail(next: ComponentDetail) {
    setDetail(next);
    if (componentUsesCatalog(component)) setStep('catalog');
    else confirm(next, null);
  }

  function handlePick(fabric: Fabric) {
    markFabricUsed(fabric.id);
    setCatalogOpen(false);
    confirm(detail, { label: fabricLabel(fabric), unit: fabric.unit, unitPrice: fabric.unitPrice });
  }

  return (
    <ScrollView contentContainerClassName="gap-3 p-6">
      {step === 'layer' && (
        <View className="flex-row flex-wrap gap-3">
          {targets.map((layer) => (
            <ChoiceButton key={layer.id} label={names.get(layer.id) ?? ''} disabled={false} onPress={() => chooseLayer(layer.id)} />
          ))}
        </View>
      )}

      {step === 'detail' && kind === 'gatherSide' && (
        <View className="flex-row flex-wrap gap-3">
          {GATHER_SIDES.map((value) => (
            <ChoiceButton key={value} label={OPTION_LABELS.gather[value]} disabled={false} onPress={() => chooseDetail(value)} />
          ))}
        </View>
      )}

      {step === 'detail' && kind === 'side' && (
        <View className="flex-row flex-wrap gap-3">
          {SIDES.map((value) => (
            <ChoiceButton key={value} label={OPTION_LABELS.side[value]} disabled={false} onPress={() => chooseDetail(value)} />
          ))}
          {(component === 'motor' || component === 'reducer') && <ChoiceButton label="Yönsüz Devam" disabled={false} onPress={() => chooseDetail(null)} />}
        </View>
      )}

      {step === 'detail' && kind === 'color' && (
        <View className="flex-row flex-wrap gap-3">
          <ChoiceButton label="Renk Seç" disabled={false} onPress={() => setColorOpen(true)} />
          <ChoiceButton label="Renksiz Ekle" disabled={false} onPress={() => chooseDetail(null)} />
        </View>
      )}

      {step === 'catalog' && (
        <View className="flex-row flex-wrap gap-3">
          <ChoiceButton label="Katalogdan Seç" disabled={false} onPress={() => setCatalogOpen(true)} />
          <ChoiceButton label="Katalogsuz Ekle" disabled={false} onPress={() => confirm(detail, null)} />
        </View>
      )}

      <CatalogPickModal visible={catalogOpen} category="side_product" title="Yan Ürün Kataloğu" onPick={handlePick} onClose={() => setCatalogOpen(false)} />
      <ColorPickerModal
        visible={colorOpen}
        title="Kurdele Rengi"
        value={null}
        onSelect={(hex) => {
          setColorOpen(false);
          chooseDetail(hex);
        }}
        onClose={() => setColorOpen(false)}
      />
    </ScrollView>
  );
}
