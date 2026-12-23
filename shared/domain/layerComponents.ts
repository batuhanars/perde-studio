import { newId } from '../lib/id';
import { applyOptionsPatch } from './layerOptions';
import { DEFAULT_SUPPLY_STATUS } from './supplyStatus';
import {
  driveChoices,
  GATHER_ADDON_NAME,
  gatherAddonQuantity,
  isBaseAddonName,
  JUMBO_ADDON_NAME,
  layerDrive,
  OPTION_LABELS,
  ZIGIL_ADDON_NAME,
  type OptionsPatch,
  type TulGather,
} from './productOptions';
import type { CurtainSide, LayerAddon, ProductLayer, QuantityUnit } from './types';

/**
 * Ürün Ekle'deki Bileşen grubu (Teslim Revize AH): seçeneği bir perdeye kataloglu kalemiyle ekleyen SAF kurallar.
 * Fiyat üretilmez (kural 4): kalemin birim ve birim fiyatı katalog kaydından KOPYALANIR, katalogsuzda fiyat `null`.
 * Düzenleme ve kaldırma perdenin Seçenekler penceresinde kalır. RN/Skia import etmez.
 */

export type LayerComponent = 'gather' | 'motor' | 'reducer' | 'ribbon' | 'jumbo' | 'zigil';

/** Etiketler tek yerde, grup içindeki sıra: Toplama, Motor, Redüktör, Kurdele, Jumbo Kasa, Zıgıl. Bordür, Saçak, Bulyon yalnız fon seçeneklerinde (Teslim Revize AI). */
export const LAYER_COMPONENTS: readonly { component: LayerComponent; label: string }[] = [
  { component: 'gather', label: GATHER_ADDON_NAME },
  { component: 'motor', label: OPTION_LABELS.drive.motor },
  { component: 'reducer', label: OPTION_LABELS.drive.reducer },
  { component: 'ribbon', label: 'Kurdele' },
  { component: 'jumbo', label: JUMBO_ADDON_NAME },
  { component: 'zigil', label: ZIGIL_ADDON_NAME },
];

export function layerComponentLabel(component: LayerComponent): string {
  return LAYER_COMPONENTS.find((entry) => entry.component === component)?.label ?? '';
}

/** Detay adımı: tül toplaması taraf (Sol, Sağ, Sol + Sağ), yön, kurdele rengi ya da adım yok. */
export type ComponentDetailKind = 'gatherSide' | 'side' | 'color' | 'none';

/** Katalogdan seçilen kayıttan kopyalanan alanlar; `label` kalem adının "Taban · label" kısmı. */
export interface ComponentPick {
  label: string;
  unit: QuantityUnit;
  unitPrice: number | null;
}

/** Taraf, tül toplama tarafı ya da renk (hex); adımsız bileşende `null`. */
export type ComponentDetail = CurtainSide | TulGather | string | null;

/** Kalem adının tabanı (kurdele kalem açmaz). */
const BASE_NAMES: Record<Exclude<LayerComponent, 'ribbon'>, string> = {
  gather: GATHER_ADDON_NAME,
  motor: OPTION_LABELS.drive.motor,
  reducer: OPTION_LABELS.drive.reducer,
  jumbo: JUMBO_ADDON_NAME,
  zigil: ZIGIL_ADDON_NAME,
};

function canTake(layer: ProductLayer, component: LayerComponent): boolean {
  switch (component) {
    case 'gather':
      return (layer.type === 'tul' && layer.options.gather === null) || (layer.type === 'fon' && !layer.options.gather);
    case 'motor':
    case 'reducer': {
      const kind = component === 'motor' ? 'motor' : 'reducer';
      // Tül stor çiftinde ayar yalnız başlangıç bölmesinde (Revize AE); stor bölmesi hedef değil.
      if (layer.type === 'tul_stor' && layer.pairPart === 'stor') return false;
      return driveChoices(layer).includes(kind) && layerDrive(layer)?.kind !== kind;
    }
    case 'ribbon':
      return layer.type === 'jaluzi' && !layer.options.ribbon;
    case 'zigil':
      return layer.type === 'jaluzi' && layer.options.zigil !== true;
    case 'jumbo':
      return (layer.type === 'stor' || layer.type === 'zebra') && layer.options.jumboFrame !== true;
  }
}

/**
 * Bileşenin eklenebileceği katmanlar, pencere sırasıyla. Plise, güneşlik, rustik ve duvar kağıdı hiç hedef değil;
 * zaten o bileşene sahip olan katman listelenmez.
 */
export function componentTargets(layers: readonly ProductLayer[], component: LayerComponent): ProductLayer[] {
  return layers.filter((layer) => canTake(layer, component));
}

/** Katman bu bileşeni türü gereği taşıyabilir mi (zaten sahip olup olmadığına bakmadan). `canTake` = bu + henüz yok. */
function canHost(layer: ProductLayer, component: LayerComponent): boolean {
  switch (component) {
    case 'gather':
      return layer.type === 'tul' || layer.type === 'fon';
    case 'motor':
    case 'reducer':
      if (layer.type === 'tul_stor' && layer.pairPart === 'stor') return false;
      return driveChoices(layer).includes(component);
    case 'ribbon':
    case 'zigil':
      return layer.type === 'jaluzi';
    case 'jumbo':
      return layer.type === 'stor' || layer.type === 'zebra';
  }
}

/** Pencerede hedef perde hiç yokken gri düğmenin altındaki kısa neden. */
const NO_HOST_HINTS: Record<LayerComponent, string> = {
  gather: 'Tül ya da fon yok',
  motor: 'Uygun mekanik yok',
  reducer: 'Jaluzi yok',
  ribbon: 'Jaluzi yok',
  jumbo: 'Stor ya da zebra yok',
  zigil: 'Jaluzi yok',
};

/**
 * Bileşen neden eklenemiyor: eklenebiliyorsa `null`. Pencerede taşıyabilecek perde yoksa hangi perde gerektiği,
 * varsa ama hepsinde zaten ekliyse "Hepsinde ekli". Ürün Ekle'deki gri düğme bunu yazar, perdeci "neden basamıyorum"
 * diye kalmasın.
 */
export function componentUnavailableHint(layers: readonly ProductLayer[], component: LayerComponent): string | null {
  if (componentTargets(layers, component).length > 0) return null;
  return layers.some((layer) => canHost(layer, component)) ? 'Hepsinde ekli' : NO_HOST_HINTS[component];
}

export function componentDetailKind(component: LayerComponent, layer: ProductLayer): ComponentDetailKind {
  switch (component) {
    case 'gather':
      return layer.type === 'tul' ? 'gatherSide' : 'none';
    case 'motor':
    case 'reducer':
      return 'side';
    case 'ribbon':
      return 'color';
    case 'jumbo':
    case 'zigil':
      return 'none';
  }
}

/** Katalogdan seçim adımı var mı: Kurdele hariç hepsi. */
export function componentUsesCatalog(component: LayerComponent): boolean {
  return component !== 'ribbon';
}

function optionsPatchFor(layer: ProductLayer, component: LayerComponent, detail: ComponentDetail): OptionsPatch | null {
  const side = detail === 'left' || detail === 'right' ? detail : null;
  switch (component) {
    case 'gather':
      if (layer.type === 'tul') return detail === 'left' || detail === 'right' || detail === 'both' ? { gather: detail } : null;
      return { gather: true };
    // Motor ve Redüktör yönsüz eklenmez (Teslim Revize AI): yön yoksa seçenek yazılamaz.
    case 'motor':
      return side === null ? null : ({ drive: { kind: 'motor', side } } as OptionsPatch);
    case 'reducer':
      return side === null ? null : ({ drive: { kind: 'reducer', side } } as OptionsPatch);
    case 'ribbon':
      return { ribbon: true, ribbonColor: detail !== null && detail !== 'left' && detail !== 'right' ? detail : null };
    case 'jumbo':
      return { jumboFrame: true } as OptionsPatch;
    case 'zigil':
      return { zigil: true };
  }
}

/**
 * Bileşeni perdeye ekler: önce seçeneği yazar (`applyOptionsPatch`: otomatik kalem davranışı), sonra `pick` varsa
 * kalemi `Taban · label` adıyla, katalogdaki birim ve birim fiyatla kurar (var olan otomatik kalem güncellenir, yoksa eklenir).
 * Miktar: birim adet ise toplama için tülde 1 / 2, diğerlerinde 1; metre ya da m² ise `null` (perdeci yazar).
 * Hedef uygun değilse ya da gerekli detay yoksa AYNI dizi döner.
 */
export function applyLayerComponent(
  layers: readonly ProductLayer[],
  layerId: string,
  component: LayerComponent,
  detail: ComponentDetail,
  pick: ComponentPick | null
): ProductLayer[] {
  const layer = layers.find((candidate) => candidate.id === layerId);
  if (layer === undefined || !canTake(layer, component)) return layers as ProductLayer[];
  const patch = optionsPatchFor(layer, component, detail);
  if (patch === null) return layers as ProductLayer[];

  const patched = applyOptionsPatch(layers, layerId, patch);
  if (pick === null || !componentUsesCatalog(component)) return patched;
  const index = patched.findIndex((candidate) => candidate.id === layerId);
  if (index === -1) return patched;

  const after = patched[index];
  const base = BASE_NAMES[component as Exclude<LayerComponent, 'ribbon'>];
  const source: LayerAddon['source'] = component === 'motor' || component === 'reducer' ? 'drive' : 'option';
  const quantity = pick.unit === 'adet' ? (component === 'gather' ? gatherAddonQuantity(after) : 1) : null;
  const fields = { name: `${base} · ${pick.label}`, unit: pick.unit, quantity, unitPrice: pick.unitPrice };

  // Motorda tek `drive` kalemi var (seçenek yazılırken kendiliğinden açılmış olabilir); öbürlerinde tabanın `option` kalemi.
  const existing = after.addons.find((addon) => addon.source === source && (source === 'drive' || isBaseAddonName(addon.name, base)));
  const addons: LayerAddon[] =
    existing === undefined
      ? source === 'drive'
        ? [{ id: newId(), ...fields, source, supplyStatus: DEFAULT_SUPPLY_STATUS, supplyOrderedAt: null }, ...after.addons]
        : [...after.addons, { id: newId(), ...fields, source, supplyStatus: DEFAULT_SUPPLY_STATUS, supplyOrderedAt: null }]
      : after.addons.map((addon) => (addon.id === existing.id ? { ...addon, ...fields } : addon));
  const result = patched.slice();
  result[index] = { ...after, addons } as ProductLayer;
  return result;
}
