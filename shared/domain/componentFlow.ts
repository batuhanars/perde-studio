import {
  componentTargets,
  componentUsesCatalog,
  type ComponentDetailKind,
  type LayerComponent,
} from './layerComponents';
import { optionsLabel, productLayerLabels } from './product';
import type { ProductLayer } from './types';

/**
 * Ürün Ekle > Bileşen akışının adım kuralları (Web D4a2: tablet `ComponentAddFlow.tsx`ten taşındı).
 * Akış: Perde -> Detay -> Katalog. Tek hedef varsa perde adımı, detayı olmayan bileşende detay adımı atlanır.
 */
export type ComponentFlowStep = 'layer' | 'detail' | 'catalog';

/** Adım başlığı: pencere başlığı "Toplama · Perde" gibi yazılır. */
export const COMPONENT_STEP_TITLES: Record<ComponentFlowStep, string> = {
  layer: 'Perde',
  detail: 'Detay',
  catalog: 'Katalog',
};

/** Detay adımı sonrası ilk adım: detayı olan bileşen detaya, yoksa katalog kullanan bileşen kataloğa, diğeri detaya (doğrudan ekler). */
export function stepAfterComponentLayer(kind: ComponentDetailKind | null, component: LayerComponent): ComponentFlowStep {
  if (kind !== null && kind !== 'none') return 'detail';
  return componentUsesCatalog(component) ? 'catalog' : 'detail';
}

/** Adımsız geçilen ilk adım: tek hedef varsa perde sorulmaz; detay yoksa doğrudan katalog. */
export function firstComponentStep(targets: readonly ProductLayer[], kind: ComponentDetailKind | null, component: LayerComponent): ComponentFlowStep {
  if (targets.length > 1) return 'layer';
  return stepAfterComponentLayer(kind, component);
}

/** Perde adımındaki seçenekler: bileşenin eklenebileceği perdeler ve ad etiketleri. */
export function componentTargetChoices(layers: readonly ProductLayer[], component: LayerComponent): { layer: ProductLayer; label: string }[] {
  const labels = productLayerLabels(layers);
  const names = new Map(layers.map((layer, index) => [layer.id, optionsLabel(layer, labels[index])]));
  return componentTargets(layers, component).map((layer) => ({ layer, label: names.get(layer.id) ?? '' }));
}

